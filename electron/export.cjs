const fs = require("node:fs/promises");
const { totalmem } = require("node:os");
const path = require("node:path");
const { createInterface } = require("node:readline");
function followProgress(stream, onTime) {
  // FFmpeg reports the encoded media position in microseconds on stdout.
  createInterface({ input: stream, crlfDelay: Infinity }).on("line", (line) => {
    const match = /^out_time_us=(\d+)$/.exec(line);
    if (match) onTime(Number(match[1]) / 1e6);
  });
}
function exportSettings(options) {
  const format = options.format ?? "mp4";
  if (!["mp4", "mov", "mkv", "webm"].includes(format))
    throw Error("Unbekanntes Videoformat.");
  const height = [720, 1080, 1440, 2160].includes(options.height)
    ? options.height
    : 1080;
  const fps = [24, 30, 60].includes(options.fps) ? options.fps : 30;
  const web = format === "webm",
    high = options.quality === "high";
  return {
    height,
    width: (height * 16) / 9,
    fps,
    format,
    video: web
      ? [
          "-c:v",
          "libvpx-vp9",
          "-b:v",
          "0",
          "-crf",
          high ? "24" : "31",
          "-row-mt",
          "1",
          "-cpu-used",
          "4",
        ]
      : [
          "-c:v",
          "libx264",
          "-preset",
          totalmem() < 2 * 1024 ** 3 ? "ultrafast" : "fast",
          "-crf",
          high ? "18" : "22",
        ],
    audio: ["-c:a", web ? "libopus" : "aac", "-b:a", high ? "192k" : "128k"],
    flags: ["mp4", "mov"].includes(format) ? ["-movflags", "+faststart"] : [],
  };
}
function outputName(name) {
  const base = String(name ?? "")
    .trim()
    .replace(/\.(mp4|mov|mkv|webm)$/i, "")
    .trim();
  if (
    !base ||
    /[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(base) ||
    /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(base)
  )
    throw Error("Bitte einen gültigen Dateinamen ohne Pfad eingeben.");
  return base;
}
// Exclusive creation also protects the original when editing an existing video.
async function publish(source, folder, name, format) {
  for (let i = 1; ; i++) {
    const target = path.join(
      folder,
      name + (i === 1 ? "" : " (" + i + ")") + "." + format,
    );
    try {
      await fs.copyFile(source, target, fs.constants.COPYFILE_EXCL);
      return target;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
  }
}
module.exports = { exportSettings, outputName, publish, followProgress };
