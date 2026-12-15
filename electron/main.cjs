const {
  app,
  BrowserWindow,
  ipcMain,
  desktopCapturer,
  dialog,
  shell,
  session,
} = require("electron");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const {
  exportSettings,
  outputName,
  publish,
  followProgress,
} = require("./export.cjs");
const videoExtensions = ["mp4", "mov", "webm", "mkv", "avi", "m4v"];
let win,
  root,
  destination,
  temporary = false,
  exporting = false;
function inside(rel) {
  if (!root) throw Error("Open a project first");
  const p = path.resolve(root, rel);
  if (!p.startsWith(root + path.sep)) throw Error("Invalid project path");
  return p;
}
let saveQueue = Promise.resolve();
function save(p) {
  if (!root) return Promise.reject(Error("No project"));
  const folder = root,
    content = JSON.stringify(p, null, 2);
  const job = saveQueue
    .catch(() => {})
    .then(async () => {
      await fs.writeFile(path.join(folder, "project.tmp"), content);
      await fs.rename(
        path.join(folder, "project.tmp"),
        path.join(folder, "project.checkpoint"),
      );
    });
  saveQueue = job;
  return job;
}

function run(args, inspect = false, onTime) {
  return new Promise((resolve, reject) => {
    const binary = app.isPackaged
      ? path.join(
          process.resourcesPath,
          "ffmpeg",
          process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg",
        )
      : require("ffmpeg-static");
    let log = "";
    if (onTime)
      args = [
        "-progress",
        "pipe:1",
        "-nostats",
        "-stats_period",
        "0.2",
        ...args,
      ];
    const child = spawn(binary, args);
    if (onTime) followProgress(child.stdout, onTime);
    child.stderr.on("data", (d) => (log = (log + d).slice(-6000)));
    child.on("error", reject);
    child.on("close", (c) =>
      inspect
        ? resolve(/Stream[^\n]*Audio:/.test(log))
        : c === 0
          ? resolve()
          : reject(Error(log)),
    );
  });
}
ipcMain.handle("sources", async () => {
  const s = await desktopCapturer.getSources({
    types: ["screen", "window"],
    thumbnailSize: { width: 300, height: 180 },
  });
  return s.map((x) => ({
    id: x.id,
    name: x.name,
    thumbnail: x.thumbnail.toDataURL(),
  }));
});
async function chooseFolder() {
  const d = await dialog.showOpenDialog(win, {
    title: "Speicherort für das fertige Video",
    buttonLabel: "Ordner auswählen",
    defaultPath: destination || app.getPath("videos"),
    properties: ["openDirectory", "createDirectory"],
  });
  return d.canceled ? null : d.filePaths[0];
}
function workspace() {
  return { root, destination, temporary };
}
async function scratch() {
  const dir = await fs.mkdtemp(
    path.join(app.getPath("temp"), "checkpoint-session-"),
  );
  await fs.mkdir(path.join(dir, "media"));
  return dir;
}
async function useWorkspace(dir, folder, isTemp) {
  if (exporting) throw Error("Bitte zuerst den Export abschließen.");
  await saveQueue.catch(() => {});
  const old = temporary && root !== dir ? root : null;
  if (
    old &&
    [dir, folder].some((p) => p === old || p.startsWith(old + path.sep))
  )
    throw Error(
      "Bitte einen Speicherort außerhalb des temporären Projekts wählen.",
    );
  root = dir;
  destination = folder;
  temporary = isTemp;
  if (old)
    await fs.rm(old, { recursive: true, force: true }).catch(console.warn);
}
ipcMain.handle("create", async () => {
  const folder = await chooseFolder();
  if (!folder) return null;
  await useWorkspace(await scratch(), folder, true);
  return workspace();
});
ipcMain.handle("chooseDestination", async () => {
  const folder = await chooseFolder();
  if (
    folder &&
    temporary &&
    (folder === root || folder.startsWith(root + path.sep))
  )
    throw Error("Bitte einen dauerhaften Speicherort wählen.");
  if (folder) destination = folder;
  return folder;
});
ipcMain.handle("keepProject", async (_, project) => {
  if (!temporary || exporting) return null;
  const d = await dialog.showSaveDialog(win, {
    title: "Bearbeitbares Projekt zusätzlich speichern",
    defaultPath: path.join(
      destination,
      path.basename(project.name) + ".checkpoint-project",
    ),
  });
  if (d.canceled) return null;
  await save(project);
  // Never merge a project into an existing directory.
  await fs.mkdir(d.filePath);
  for (const entry of ["media", "project.checkpoint"]) {
    await fs.cp(path.join(root, entry), path.join(d.filePath, entry), {
      recursive: true,
      force: false,
      errorOnExist: true,
    });
  }
  await useWorkspace(d.filePath, destination, false);
  return workspace();
});
ipcMain.handle("open", async () => {
  const d = await dialog.showOpenDialog(win, {
    title: "Video oder Projekt öffnen",
    filters: [
      {
        name: "Videos und Projekte",
        extensions: [...videoExtensions, "checkpoint"],
      },
      { name: "Video", extensions: videoExtensions },
      { name: "Checkpoint-Projekt", extensions: ["checkpoint"] },
    ],
    properties: ["openFile"],
  });
  if (d.canceled) return null;
  const file = d.filePaths[0];
  if (videoExtensions.includes(path.extname(file).slice(1).toLowerCase())) {
    const dir = await scratch();
    try {
      const [video] = await importFiles([file], false, dir);
      await useWorkspace(dir, path.dirname(file), true);
      return { ...workspace(), video, name: path.parse(file).name };
    } catch (error) {
      await fs.rm(dir, { recursive: true, force: true });
      throw error;
    }
  }
  const project = JSON.parse(await fs.readFile(file, "utf8"));
  if (
    project.version !== 1 ||
    !Array.isArray(project.clips) ||
    !Array.isArray(project.takes)
  )
    throw Error("Nicht unterstütztes Projekt.");
  const dir = path.dirname(file);
  await useWorkspace(dir, dir, false);
  return { ...workspace(), project };
});
ipcMain.handle("save", (_, p, workspaceRoot) => {
  if (workspaceRoot && workspaceRoot !== root) return;
  return save(p);
});
ipcMain.handle("write", async (_, rel, data) => {
  const p = inside(rel);
  await fs.writeFile(p, Buffer.from(data));
  return rel;
});
ipcMain.handle(
  "read",
  async (_, rel) => new Uint8Array(await fs.readFile(inside(rel))),
);
ipcMain.handle("hasAudio", (_, rel) => run(["-i", inside(rel)], true));
ipcMain.handle("importMedia", async (_, kind) => {
  if (!root) throw Error("Bitte zuerst ein Projekt erstellen oder öffnen.");
  const audio = kind === "audio";
  const d = await dialog.showOpenDialog(win, {
    title: audio ? "Audio importieren" : "Video importieren",
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: audio ? "Audio" : "Video",
        extensions: audio
          ? [
              "wav",
              "mp3",
              "m4a",
              "flac",
              "ogg",
              "aac",
              "aiff",
              "aif",
              "wma",
              "opus",
            ]
          : videoExtensions,
      },
    ],
  });
  if (d.canceled) return [];
  return importFiles(d.filePaths, audio, root);
});
async function importFiles(files, audio, dir) {
  const result = [];
  for (const file of files) {
    let duration = 0;
    const id = randomUUID(),
      sourcePath = "media/" + id + "-original" + path.extname(file);
    const rel = "media/" + id + (audio ? ".wav" : ".mp4");
    try {
      await fs.copyFile(file, path.join(dir, sourcePath));
      await run(
        audio
          ? [
              "-y",
              "-i",
              path.join(dir, sourcePath),
              "-vn",
              "-c:a",
              "pcm_s16le",
              "-ar",
              "48000",
              "-ac",
              "2",
              path.join(dir, rel),
            ]
          : [
              "-y",
              "-i",
              path.join(dir, sourcePath),
              "-map",
              "0:v:0",
              "-map",
              "0:a:0?",
              "-c:v",
              "libx264",
              "-preset",
              "fast",
              "-crf",
              "20",
              "-pix_fmt",
              "yuv420p",
              "-vf",
              "scale=trunc(iw/2)*2:trunc(ih/2)*2",
              "-c:a",
              "aac",
              "-ar",
              "48000",
              "-ac",
              "2",
              "-movflags",
              "+faststart",
              path.join(dir, rel),
            ],
        false,
        (t) => {
          duration = Math.max(duration, t);
        },
      );
      if (!audio && !duration)
        throw Error("Videodauer konnte nicht ermittelt werden.");
      result.push({
        duration,
        path: rel,
        sourcePath,
        name: path.basename(file),
        hasAudio: audio || (await run(["-i", path.join(dir, rel)], true)),
      });
    } catch (error) {
      await fs.rm(path.join(dir, rel), { force: true });
      await fs.rm(path.join(dir, sourcePath), { force: true });
      throw Error(
        `Import fehlgeschlagen: ${path.basename(file)}. ${error.message}`,
      );
    }
  }
  return result;
}
ipcMain.handle("reveal", () => destination && shell.openPath(destination));
ipcMain.handle("exportVideo", async (event, project, options = {}) => {
  if (exporting) throw Error("Es läuft bereits ein Export.");
  if (!destination || !project.clips.length)
    throw Error("Kein Video zum Exportieren.");
  const folder = destination;
  const name = outputName(options.name ?? project.name);
  const preset = exportSettings(options);
  const { height, width, fps, format } = preset;
  const total = project.clips.reduce((sum, c) => sum + (c.out - c.in), 0);
  if (!Number.isFinite(total) || total <= 0)
    throw Error("Ungültige Videolänge.");
  const tracks = (project.audioTracks || []).filter(
    (t) => !t.muted && t.start < total && t.out > t.in,
  );
  let previous = -1;
  function report(value) {
    const percent = Math.floor(value);
    if (percent <= previous) return;
    previous = percent;
    event?.sender?.send("export:progress", percent);
    win?.setProgressBar(percent / 100);
  }
  const encodingEnd = tracks.length ? 88 : 95;
  const concatEnd = tracks.length ? 91 : 99;
  async function encode(args, start, end, seconds) {
    await run(args, false, (t) =>
      report(start + (end - start) * Math.min(1, t / seconds)),
    );
    report(end);
  }
  let temp;
  exporting = true;
  try {
    report(0);
    temp = await fs.mkdtemp(
      path.join(app.getPath("temp"), "checkpoint-export-"),
    );
    const files = [];
    let timelineOffset = 0;
    const sourceAudio = new Map();
    for (let i = 0; i < project.clips.length; i++) {
      const c = project.clips[i],
        take = project.takes.find((t) => t.id === c.takeId);
      if (!take) throw Error("Missing take");
      const out = path.join(temp, `part-${i}.${format}`);
      const args = [
        "-y",
        "-ss",
        String(c.in),
        "-t",
        String(c.out - c.in),
        "-i",
        inside(take.video),
      ];
      const audio = [];
      const clipGain = c.muted ? 0 : Math.max(0, Math.min(1, c.volume ?? 1));
      if (!take.system && !take.mic) {
        if (!sourceAudio.has(take.video))
          sourceAudio.set(
            take.video,
            await run(["-i", inside(take.video)], true),
          );
        if (sourceAudio.get(take.video))
          audio.push(
            `[0:a]volume=${(project.disabledAudioSources?.includes("system") ? 0 : project.volume.system) * clipGain}`,
          );
      }
      let idx = 1;
      for (const a of ["system", "mic"])
        if (take[a]) {
          args.push(
            "-ss",
            String(c.in),
            "-t",
            String(c.out - c.in),
            "-i",
            inside(take[a]),
          );
          audio.push(
            `[${idx++}:a]volume=${(project.disabledAudioSources?.includes(a) ? 0 : project.volume[a]) * clipGain}`,
          );
        }
      // Every segment has an audio stream of exactly its video length.
      args.push(
        "-f",
        "lavfi",
        "-t",
        String(c.out - c.in),
        "-i",
        "anullsrc=r=48000:cl=stereo",
      );
      audio.push(`[${idx++}:a]anull`);
      args.push(
        "-filter_complex",
        audio.map((a, j) => a + `[a${j}]`).join(";") +
          ";" +
          audio.map((_, j) => `[a${j}]`).join("") +
          `amix=inputs=${audio.length}:normalize=0,apad,atrim=duration=${c.out - c.in}[mix]`,
        "-map",
        "0:v:0",
        "-map",
        "[mix]",
        ...preset.audio,
      );
      args.push(
        "-vf",
        `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
        "-r",
        String(fps),
        ...preset.video,
        "-pix_fmt",
        "yuv420p",
        "-ar",
        "48000",
        "-ac",
        "2",
        out,
      );
      const seconds = c.out - c.in;
      await encode(
        args,
        (encodingEnd * timelineOffset) / total,
        (encodingEnd * (timelineOffset + seconds)) / total,
        seconds,
      );
      files.push(out);
      timelineOffset += c.out - c.in;
    }
    const list = path.join(temp, "concat.txt");
    await fs.writeFile(
      list,
      files.map((f) => `file '${path.basename(f)}'`).join("\n"),
    );
    const sequence = path.join(temp, "sequence." + format);
    await encode(
      [
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        list,
        "-c",
        "copy",
        ...preset.flags,
        sequence,
      ],
      encodingEnd,
      concatEnd,
      total,
    );
    let output = sequence;
    if (tracks.length) {
      output = path.join(temp, "mixed." + format);
      const args = ["-y", "-i", sequence];
      const filters = ["[0:a]anull[original]"],
        labels = ["[original]"];
      for (const [i, track] of tracks.entries()) {
        const length = track.out - track.in;
        args.push(
          "-ss",
          String(track.in),
          "-t",
          String(length),
          "-i",
          inside(track.path),
        );
        let filter = `[${i + 1}:a]asetpts=PTS-STARTPTS,volume=${Math.max(0, Math.min(1, track.volume ?? 1))}`;
        if (track.fadeIn > 0)
          filter += `,afade=t=in:st=0:d=${Math.min(length, track.fadeIn)}`;
        if (track.fadeOut > 0) {
          const fade = Math.min(length, track.fadeOut);
          filter += `,afade=t=out:st=${length - fade}:d=${fade}`;
        }
        filter += `,adelay=${Math.round(Math.max(0, track.start) * 1000)}:all=1[a${i}]`;
        filters.push(filter);
        labels.push(`[a${i}]`);
      }
      filters.push(
        labels.join("") +
          `amix=inputs=${labels.length}:normalize=0,alimiter=limit=0.95:level=0:latency=1,apad,atrim=duration=${timelineOffset}[mix]`,
      );
      args.push(
        "-filter_complex",
        filters.join(";"),
        "-map",
        "0:v:0",
        "-map",
        "[mix]",
        "-c:v",
        "copy",
        ...preset.audio,
        "-ar",
        "48000",
        "-ac",
        "2",
        "-t",
        String(timelineOffset),
        ...preset.flags,
        output,
      );
      await encode(args, concatEnd, 99, total);
    }
    const file = await publish(output, folder, name, format);
    report(100);
    return file;
  } finally {
    exporting = false;
    win?.setProgressBar(-1);
    if (temp)
      await fs.rm(temp, { recursive: true, force: true }).catch(console.warn);
  }
});
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) =>
    cb(wc === win?.webContents && ["media", "display-capture"].includes(p)),
  );
  win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1050,
    minHeight: 740,
    icon: app.isPackaged
      ? path.join(process.resourcesPath, "icon.png")
      : path.join(__dirname, "../build/icon.png"),
    backgroundColor: "#121e2b",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  require("./floating.cjs")(win);
  win.on("close", (e) => {
    if (exporting) {
      e.preventDefault();
      return;
    }
    const result = dialog.showMessageBoxSync(win, {
      type: "question",
      buttons: ["Weiterarbeiten", "Beenden"],
      defaultId: 0,
      cancelId: 0,
      message: "Checkpoint Studio beenden?",
      detail: temporary
        ? "Die temporären Takes und Schnitte werden gelöscht. Exportierte Videos bleiben erhalten. Du kannst dein Projekt vorher unter Einstellungen sichern."
        : "Beende zuerst laufende Aufnahmen. Gespeicherte Projekte bleiben erhalten.",
    });
    if (result === 0) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.loadFile(path.join(__dirname, "../dist/index.html"));
});
app.on("window-all-closed", async () => {
  await saveQueue.catch(() => {});
  if (temporary)
    await fs.rm(root, { recursive: true, force: true }).catch(console.warn);
  app.quit();
});
