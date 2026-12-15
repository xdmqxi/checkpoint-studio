import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Video,
  Scissors,
  Settings,
  Plus,
  FolderOpen,
  Flag,
  Mic,
  Monitor,
  Square,
  Pause,
  Play,
  RotateCcw,
  Download,
  Trash2,
  ChevronRight,
  Film,
  Volume2,
  Check,
  Command,
  Type,
} from "lucide-react";
import { duration, retake } from "./model.mjs";
import "./style.css";
import {
  locateTime,
  timelineTime,
  reconcileCheckpoints,
} from "./checkpoints.mjs";
import { Floating } from "./Floating";
import { RecordingSession } from "./recording";
import { defaultText, type LiveText } from "./compositor";
import { LiveTimeline } from "./live-model.mjs";
declare global {
  interface Window {
    studio: any;
  }
}
import type { Take, Project, AudioTrack } from "./project";
import { ShortcutSettings, loadShortcuts } from "./ShortcutSettings";
import { actionFor, displayKey, recordingKeys } from "./shortcuts.mjs";
import { StudioEditor } from "./StudioEditor";
const empty = (): Project => ({
  version: 1,
  name: "Mein Tutorial",
  takes: [],
  clips: [],
  checkpoints: [],
  volume: { mic: 1, system: 1 },
});
const fmt = (t: number) =>
  `${Math.floor(t / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(t % 60)
    .toString()
    .padStart(2, "0")}`;
function App() {
  const [page, setPage] = useState("dashboard"),
    [p, setP] = useState<Project>(empty),
    [workspace, setWorkspace] = useState({
      root: "",
      destination: "",
      temporary: false,
    }),
    [shortcuts, setShortcuts] = useState(loadShortcuts),
    [unavailable, setUnavailable] = useState<string[]>([]),
    [sources, setSources] = useState<any[]>([]),
    [source, setSource] = useState(""),
    [mic, setMic] = useState(true),
    [system, setSystem] = useState(false),
    [fps, setFps] = useState(30),
    [quality, setQuality] = useState(1080),
    [status, setStatus] = useState("idle"),
    [elapsed, setElapsed] = useState(0),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [work, setWork] = useState("Medien werden verarbeitet …"),
    [exportProgress, setExportProgress] = useState<number | null>(null),
    [selected, setSelected] = useState(""),
    [playhead, setPlayhead] = useState(0),
    [theme, setTheme] = useState(localStorage.sapAppearance || "dark"),
    [liveText, setLiveText] = useState<LiveText>(defaultText);
  const { root, destination, temporary } = workspace;
  const active = useRef<{
      id: string;
      recording: RecordingSession;
      timeline: LiveTimeline;
      textEvents: { time: number; text: LiveText }[];
    } | null>(null),
    textRef = useRef(liveText),
    commands = useRef<(c: any) => void>(() => {}),
    clock = useRef(0),
    history = useRef<Project[]>([]),
    future = useRef<Project[]>([]),
    project = useRef(p),
    statusRef = useRef(status);
  textRef.current = liveText;
  project.current = p;
  statusRef.current = status;
  const notice = (e: any) => setMessage(e?.message || String(e));
  const change = (n: Project) => {
    history.current.push(project.current);
    future.current = [];
    const normalized = reconcileCheckpoints(project.current, n);
    project.current = normalized;
    setP(normalized);
  };
  const clip = p.clips.find((c) => c.id === selected);
  const take = p.takes.find((t) => t.id === clip?.takeId);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.sapAppearance = theme;
  }, [theme]);
  useEffect(() => {
    if (root) {
      const t = setTimeout(
        () => window.studio.save(p, root).catch(notice),
        500,
      );
      return () => clearTimeout(t);
    }
  }, [p, root]);
  useEffect(
    () =>
      window.studio.onExportProgress?.((value: number) =>
        setExportProgress(value),
      ),
    [],
  );
  async function importAudio() {
    try {
      if (!root && !(await create())) return;
      setBusy(true);
      setWork("Audio wird importiert und vorbereitet …");
      setExportProgress(null);
      for (const file of await window.studio.importMedia("audio")) {
        const bytes = await window.studio.read(file.path);
        const context = new AudioContext();
        let decoded: AudioBuffer;
        try {
          decoded = await context.decodeAudioData(
            bytes.buffer.slice(
              bytes.byteOffset,
              bytes.byteOffset + bytes.byteLength,
            ),
          );
        } finally {
          await context.close();
        }
        const length = decoded.duration;
        if (!Number.isFinite(length) || length <= 0)
          throw Error("Unbekannte Audiodauer");
        const channel = decoded.getChannelData(0),
          peaks: number[] = [];
        for (let i = 0; i < 200; i++) {
          const from = Math.floor((i * channel.length) / 200),
            to = Math.floor(((i + 1) * channel.length) / 200);
          let peak = 0;
          for (let j = from; j < to; j++)
            peak = Math.max(peak, Math.abs(channel[j]));
          peaks.push(peak);
        }
        const max = Math.max(...peaks, 0.001);
        const normalized = peaks.map((v) => v / max);
        const old = project.current,
          id = crypto.randomUUID();
        const start = timelineTime(old, selected, playhead);
        const tracks = old.audioTracks || [];
        const lane =
          [0, 1, 2].find(
            (lane) =>
              !tracks.some(
                (t) =>
                  (t.lane || 0) === lane &&
                  t.start < start + length &&
                  t.start + t.out - t.in > start,
              ),
          ) ?? 0;
        const track: AudioTrack = {
          ...file,
          id,
          assetId: id,
          start,
          in: 0,
          out: length,
          duration: length,
          volume: 1,
          lane,
          fadeIn: 0,
          fadeOut: 0,
          peaks: normalized,
        };
        change({
          ...old,
          audioTracks: [...tracks, track],
          audioLibrary: [...(old.audioLibrary || tracks), track],
        });
      }
      setPage("editor");
    } catch (e) {
      notice(e);
    } finally {
      setBusy(false);
    }
  }
  function canReplace() {
    return (
      !temporary ||
      (!p.takes.length && !p.audioLibrary?.length) ||
      window.confirm(
        "Temporäre Aufnahmen und Schnitte verwerfen? Exportierte Videos bleiben erhalten. Unter Einstellungen kannst du dein Projekt vorher sichern.",
      )
    );
  }
  function resetWorkspace(r: typeof workspace, next: Project) {
    setWorkspace({
      root: r.root,
      destination: r.destination,
      temporary: r.temporary,
    });
    project.current = next;
    setP(next);
    setSource("");
    setSelected(next.clips[0]?.id || "");
    setPlayhead(next.clips[0]?.in || 0);
    setElapsed(0);
    setMessage("");
    history.current = [];
    future.current = [];
  }
  async function create() {
    if (status !== "idle" || !canReplace()) return false;
    try {
      if (root) await window.studio.save(project.current, root);
      const r = await window.studio.create();
      if (!r) return false;
      resetWorkspace(r, empty());
      return true;
    } catch (e) {
      notice(e);
      return false;
    }
  }
  async function chooseDestination() {
    try {
      const folder = await window.studio.chooseDestination();
      if (folder) setWorkspace({ ...workspace, destination: folder });
    } catch (e) {
      notice(e);
    }
  }
  async function keepProject() {
    setBusy(true);
    setWork("Projekt wird gesichert …");
    try {
      const r = await window.studio.keepProject(p);
      if (r) {
        setWorkspace(r);
        setMessage("Projekt gesichert: " + r.root);
      }
    } catch (e) {
      notice(e);
    } finally {
      setBusy(false);
    }
  }
  function goToRecorder() {
    setSource("");
    setMessage("");
    setPage("recorder");
    void loadSources();
  }
  async function open() {
    if (status !== "idle" || !canReplace()) return;
    try {
      if (root) await window.studio.save(project.current, root);
      setWork("Video oder Projekt wird geöffnet …");
      setBusy(true);
      const r = await window.studio.open();
      if (r) {
        if (r.video) {
          const next = { ...empty(), name: r.name };
          appendVideo(next, r.video);
          resetWorkspace(r, next);
          setPage("editor");
          return;
        }
        const next = reconcileCheckpoints(r.project, r.project);
        if (!next.audioLibrary)
          next.audioLibrary = (next.audioTracks || [])
            .filter(
              (t: AudioTrack, i: number, a: AudioTrack[]) =>
                a.findIndex((x) => x.path === t.path) === i,
            )
            .map((t: AudioTrack) => ({
              ...t,
              in: 0,
              out: t.duration || t.out,
              duration: t.duration || t.out,
              assetId: t.assetId || t.id,
            }));
        resetWorkspace(r, next);
        setPage("editor");
      }
    } catch (e) {
      notice(e);
    } finally {
      setBusy(false);
    }
  }
  async function loadSources() {
    try {
      setSources(await window.studio.sources());
    } catch (e) {
      notice(e);
    }
  }
  function updateText(next: LiveText) {
    textRef.current = next;
    setLiveText(next);
    const current = active.current;
    if (current)
      current.textEvents.push({
        time: current.recording.now(),
        text: { ...next },
      });
  }
  async function start() {
    if (active.current || statusRef.current !== "idle") return;
    try {
      if (!source) throw Error("Bitte zuerst eine Aufnahmequelle auswählen.");
      if (!root) throw Error("Bitte zuerst den Speicherort auswählen.");
      setWork("Aufnahme wird gestartet …");
      setBusy(true);
      statusRef.current = "starting";
      const recording = new RecordingSession({
        sourceId: source,
        mic,
        quality,
        fps,
        text: () => textRef.current,
        onElapsed: (n) => {
          clock.current = n;
          setElapsed(n);
        },
        onEnded: () => commands.current({ action: "stop" }),
      });
      active.current = {
        id: crypto.randomUUID(),
        recording,
        timeline: new LiveTimeline(),
        textEvents: [{ time: 0, text: { ...textRef.current } }],
      };
      await recording.start();
      clock.current = 0;
      setElapsed(0);
      statusRef.current = "recording";
      setStatus("recording");
      setMessage(
        "Die schwebende Pille bleibt über deinen Fenstern. Checkpoints und Text sind während der Aufnahme verfügbar.",
      );
    } catch (e) {
      active.current = null;
      statusRef.current = "idle";
      setStatus("idle");
      notice(e);
    } finally {
      setBusy(false);
    }
  }
  async function stop() {
    const current = active.current;
    if (!current || !["recording", "paused"].includes(statusRef.current))
      return;
    const end = current.recording.now();
    const ranges = current.timeline.snapshot(end);
    setWork("Aufnahme wird gespeichert …");
    setExportProgress(null);
    statusRef.current = "saving";
    setStatus("idle");
    setBusy(true);
    try {
      const result = await current.recording.stop();
      const t: Take = {
        id: current.id,
        video: "",
        duration: result.duration,
        textEvents: current.textEvents,
      };
      for (const { key, blob } of result.files) {
        const path = `media/${t.id}-${key}.webm`;
        await window.studio.write(path, await blob.arrayBuffer());
        (t as any)[key] = path;
      }
      const clips = ranges
        .map((r) => ({
          id: crypto.randomUUID(),
          takeId: t.id,
          in: r.in,
          out: Math.min(r.out, t.duration),
        }))
        .filter((c) => c.out > c.in + 0.001);
      const old = project.current;
      const next = {
        ...old,
        takes: [...old.takes, t],
        clips: [...old.clips, ...clips],
      };
      change(next);
      await window.studio.save(next);
      setSelected(clips[0]?.id || "");
      setPage("editor");
      setMessage(
        "Aufnahme gespeichert – Live-Text ist im Video enthalten. Verworfene Abschnitte bleiben im Original-Take erhalten.",
      );
    } catch (e) {
      notice(e);
    } finally {
      active.current = null;
      statusRef.current = "idle";
      setBusy(false);
      updateText({ ...textRef.current, enabled: false });
    }
  }
  function pause() {
    const current = active.current;
    if (!current) return;
    if (statusRef.current === "recording") {
      current.recording.pause();
      statusRef.current = "paused";
      setStatus("paused");
    } else if (statusRef.current === "paused") {
      current.recording.resume();
      statusRef.current = "recording";
      setStatus("recording");
    }
  }
  function checkpoint() {
    const current = active.current,
      old = project.current;
    const sourceNow = current?.recording.now() ?? 0;
    const time = current
      ? duration(old) + current.timeline.duration(sourceNow)
      : page === "editor" && clip
        ? timelineTime(old, clip.id, playhead)
        : duration(old);
    const sourcePosition = current
      ? { takeId: current.id, sourceTime: sourceNow }
      : page === "editor" && clip
        ? {
            takeId: clip.takeId,
            clipId: clip.id,
            sourceTime: playhead,
          }
        : {};
    change({
      ...old,
      checkpoints: [
        ...old.checkpoints,
        {
          id: crypto.randomUUID(),
          name: `Schritt ${old.checkpoints.length + 1}`,
          time,
          ...sourcePosition,
        },
      ],
    });
    setMessage(
      `Checkpoint bei ${fmt(time)} gesetzt. ${current ? "Die Aufnahme läuft weiter." : ""}`,
    );
  }
  function restore(time: number) {
    const old = project.current,
      current = active.current;
    if (current) {
      const now = current.recording.now();
      current.timeline.retake(now, Math.max(0, time - duration(old)));
      change({
        ...retake(old, time),
        checkpoints: old.checkpoints.filter((c) => c.time <= time + 0.001),
      });
      setElapsed(now);
      setMessage(
        "Zurück am Checkpoint. Erkläre direkt weiter – das Original bleibt erhalten.",
      );
    } else {
      change({
        ...retake(old, time),
        checkpoints: old.checkpoints.filter((c) => c.time <= time + 0.001),
      });
      setPage("recorder");
      setMessage(
        "Timeline zurückgesetzt. Starte einen neuen Take; das Original bleibt erhalten.",
      );
    }
  }
  commands.current = (c: any) => {
    if (c.action === "hotkeyStatus") {
      setUnavailable(c.unavailable);
      if (c.unavailable.length)
        notice(
          "Systemweit nicht verfügbar: " +
            c.unavailable
              .map((id: string) => displayKey(shortcuts[id]))
              .join(", ") +
            ". Im Aufnahmefenster kannst du diese Kürzel weiterhin verwenden.",
        );
      return;
    }
    if (statusRef.current === "idle" || !active.current) return;
    if (c.action === "pause") pause();
    if (c.action === "stop") void stop();
    if (c.action === "checkpoint") checkpoint();
    if (c.action === "retake") {
      const list = project.current.checkpoints;
      if (list.length) restore(list[list.length - 1].time);
    }
    if (c.action === "textToggle")
      updateText({ ...textRef.current, enabled: !textRef.current.enabled });
    if (c.action === "textHide")
      updateText({ ...textRef.current, enabled: false });
    if (c.action === "textChange") updateText(c.text);
  };
  useEffect(
    () => window.live.onCommand((command: any) => commands.current(command)),
    [],
  );
  useEffect(() => {
    window.live
      .publish({
        status: ["recording", "paused"].includes(status) ? status : "idle",
        elapsed:
          duration(p) +
          (active.current ? active.current.timeline.duration(elapsed) : 0),
        shortcuts: Object.fromEntries(
          Object.keys(recordingKeys).map((id) => [id, shortcuts[id]]),
        ),
        checkpointCount: p.checkpoints.length,
        lastCheckpoint: p.checkpoints.at(-1)?.name,
        text: liveText,
      })
      .catch(notice);
  }, [status, elapsed, p.checkpoints, liveText, shortcuts]);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (busy || page !== "recorder" || e.repeat) return;
      const id = actionFor(recordingKeys, shortcuts, e);
      if (!id) return;
      if (status === "idle") {
        if (id !== "record") return;
        e.preventDefault();
        void start();
      } else if (unavailable.includes(id)) {
        e.preventDefault();
        commands.current({ action: id === "record" ? "stop" : id });
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [
    busy,
    page,
    status,
    shortcuts,
    unavailable,
    source,
    quality,
    fps,
    mic,
    root,
  ]);
  function appendVideo(
    next: Project,
    file: { path: string; name: string; duration: number; hasAudio: boolean },
  ) {
    const id = crypto.randomUUID();
    next.takes.push({
      id,
      video: file.path,
      name: file.name,
      duration: file.duration,
      hasAudio: file.hasAudio,
    });
    next.clips.push({
      id: crypto.randomUUID(),
      takeId: id,
      in: 0,
      out: file.duration,
    });
  }
  async function importMedia() {
    try {
      if (!root && !(await create())) return;
      setBusy(true);
      setWork("Video wird importiert und vorbereitet …");
      setExportProgress(null);
      for (const file of await window.studio.importMedia("video")) {
        const old = project.current;
        const next = { ...old, takes: [...old.takes], clips: [...old.clips] };
        appendVideo(next, file);
        change(next);
        if (!old.clips.length) {
          setSelected(next.clips[0].id);
          setPlayhead(0);
        }
      }
      setPage("editor");
    } catch (e) {
      notice(e);
    } finally {
      setBusy(false);
    }
  }
  function undo() {
    const prev = history.current.pop();
    if (prev) {
      future.current.push(p);
      project.current = prev;
      setP(prev);
    }
  }
  function redo() {
    const n = future.current.pop();
    if (n) {
      history.current.push(p);
      project.current = n;
      setP(n);
    }
  }
  async function exportVideo(options?: any) {
    setWork(options.format.toUpperCase() + " wird exportiert …");
    setExportProgress(0);
    setBusy(true);
    try {
      const file = await window.studio.exportVideo(project.current, options);
      if (file) {
        setExportProgress(100);
        setMessage("Export abgeschlossen: " + file);
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
    } catch (e) {
      notice(e);
    } finally {
      setBusy(false);
      setExportProgress(null);
    }
  }
  const nav = [
    ["dashboard", LayoutDashboard, "Übersicht"],
    ["recorder", Video, "Aufnahme"],
    ["editor", Scissors, "Videoeditor"],
    ["settings", Settings, "Einstellungen"],
  ] as const;
  return (
    <div className={"app " + (page === "editor" ? "editing-workspace" : "")}>
      {busy && (
        <div className="busy-overlay">
          <div className="panel" role="status">
            <strong>
              {exportProgress === 100 ? "Export abgeschlossen" : work}
            </strong>
            {exportProgress !== null && (
              <div className="export-meter">
                <progress
                  aria-label="Exportfortschritt"
                  max="100"
                  value={exportProgress}
                />
                <b>{exportProgress} %</b>
              </div>
            )}
            <p>
              {exportProgress === 100
                ? "Dein Video ist gespeichert."
                : exportProgress === 99
                  ? "Datei wird gespeichert …"
                  : "Bitte das Projekt geöffnet lassen."}
            </p>
          </div>
        </div>
      )}
      <aside inert={busy}>
        <div className="brand">
          <div className="logo">
            <Flag size={23} />
          </div>
          checkpoint<span>SAP ENABLEMENT</span>
        </div>
        <div className="workspace">ARBEITSBEREICH</div>
        <nav>
          {nav.map(([id, Icon, label]) => (
            <button
              title={label}
              className={page === id ? "active" : ""}
              disabled={status !== "idle" && id !== "recorder"}
              onClick={() => setPage(id)}
              key={id}
            >
              <Icon size={19} />
              {label}
              {id === "recorder" && status !== "idle" && <i className="dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebottom">
          <div className="local">
            <span className="green" /> Lokal. Privat. Dein Projekt.
          </div>
          <small>Checkpoint Studio · 0.7.0</small>
        </div>
      </aside>
      <main inert={busy}>
        <header>
          <div>
            Workspace <ChevronRight size={14} />{" "}
            {nav.find((n) => n[0] === page)?.[2]}
          </div>
          <span className="badge">SAP WORKFLOWS</span>
        </header>
        {message && (
          <div className="notice" onClick={() => setMessage("")}>
            <span className="notice-message" title={message}>
              {message}
            </span>
            <span>×</span>
          </div>
        )}
        {page === "dashboard" && (
          <section>
            <div className="eyebrow">WISSEN TEILEN · PROZESSE ERKLÄREN</div>
            <h1>SAP-Wissen. Einfach erklärt.</h1>
            <p className="sub">
              SAP-Abläufe aufnehmen, Schritte markieren und verständliche
              Schulungsvideos erstellen.
            </p>
            <div className="hero">
              <div>
                <div className="pill">
                  <Flag size={14} /> VOM PROZESS ZUM SCHULUNGSVIDEO
                </div>
                <h2>
                  Jeden SAP-Prozess
                  <br />
                  Schritt für Schritt erklären.
                </h2>
                <p>
                  Mit Checkpoints gliederst du jeden Arbeitsschritt.
                  <br />
                  Öffne bestehende Videos und nimm direkt weiter auf.
                </p>
                <button
                  className="primary"
                  onClick={async () => {
                    if (!root || (await create())) goToRecorder();
                  }}
                >
                  <Plus size={18} /> Neue Aufnahme
                </button>
                <button className="ghost" onClick={open}>
                  <FolderOpen size={17} /> Video oder Projekt öffnen
                </button>
              </div>
              <div className="heroart">
                <div className="mockwindow">
                  <div className="mockdots">
                    ● ● ● <span>SAP · Prozessdokumentation</span>
                  </div>
                  <div className="mockcode">
                    <b>01</b> Transaktion öffnen.
                    <br />
                    <b>02</b> Schritt für Schritt.
                    <br />
                    <b>03</b> Ergebnis nachvollziehbar zeigen.
                  </div>
                  <div className="mockcontrol">
                    <span className="dot" /> {fmt(duration(p))}
                    <span />
                    <Flag size={18} />
                    <Check size={18} />
                  </div>
                </div>
                <div className="checkpointtag">
                  <span className="green" /> Prozessschritt gesichert. Weiter
                  geht’s.
                </div>
              </div>
            </div>
            <div className="sectiontitle">
              <h3>Dein Arbeitsbereich</h3>
              <span>Alles lokal gespeichert</span>
            </div>
            <div className="cards">
              <button className="card" onClick={open}>
                <FolderOpen />
                <h3>Video oder Projekt öffnen</h3>
                <p>
                  Ein Video weiter aufnehmen
                  <br />
                  oder ein Projekt fortsetzen.
                </p>
                <ChevronRight />
              </button>
              <button className="card" onClick={() => setPage("editor")}>
                <Scissors />
                <h3>Zum Videoeditor</h3>
                <p>
                  Takes auswählen, Clips schneiden
                  <br />
                  und dein Video exportieren.
                </p>
                <ChevronRight />
              </button>
              <button className="card" onClick={goToRecorder}>
                <Flag />
                <h3>Smart Retake</h3>
                <p>
                  Neue Takes anhängen.
                  <br />
                  Originale sicher behalten.
                </p>
                <ChevronRight />
              </button>
            </div>
            <div className="sectiontitle">
              <h3>Aktuelles Projekt</h3>
              <button
                disabled={!root}
                className="text"
                onClick={() => window.studio.reveal()}
              >
                Ordner anzeigen ↗
              </button>
            </div>
            <div className="projectrow">
              <div className="projecticon">
                <Film />
              </div>
              <div>
                <strong>
                  {root ? p.name : "Bereit für dein erstes Projekt"}
                </strong>
                <p>
                  {destination ||
                    "Erstelle eine Aufnahme oder öffne ein bestehendes Projekt."}
                </p>
              </div>
              <span>{p.takes.length} Takes</span>
              <span>{fmt(duration(p))}</span>
              <button onClick={() => setPage("editor")}>
                Öffnen <ChevronRight size={15} />
              </button>
            </div>
          </section>
        )}
        {page === "recorder" && (
          <section>
            <div className="eyebrow">DEIN AUFNAHMESTUDIO</div>
            <h1>Zeig, wie es geht.</h1>
            <p className="sub">
              {p.clips.length
                ? "Deine neue Aufnahme wird nach " +
                  fmt(duration(p)) +
                  " an „" +
                  p.name +
                  "“ angehängt."
                : "Wähle eine Quelle und den Speicherort für dein Video."}
            </p>
            <div className="recordgrid">
              <div className="panel">
                <div className="sectiontitle">
                  <h3>
                    <Monitor size={18} /> Aufnahmequelle
                  </h3>
                  <button onClick={loadSources}>Quellen laden</button>
                </div>
                <div className="sources">
                  {sources.length === 0 ? (
                    <div className="empty">
                      <Monitor size={42} />
                      <p>Bildschirme und Fenster laden</p>
                      <small>
                        macOS fragt eventuell nach Bildschirmaufnahme-Zugriff.
                      </small>
                    </div>
                  ) : (
                    sources.map((s) => (
                      <button
                        disabled={status !== "idle"}
                        className={
                          "source " + (source === s.id ? "chosen" : "")
                        }
                        onClick={async () => {
                          if (root || (await create())) setSource(s.id);
                        }}
                        key={s.id}
                      >
                        <img src={s.thumbnail} />
                        <span>{s.name}</span>
                        {source === s.id && <Check size={16} />}
                      </button>
                    ))
                  )}
                </div>
              </div>
              <div className="panel">
                <h3>Aufnahmeeinstellungen</h3>
                <button
                  className="destination"
                  title={destination}
                  disabled={status !== "idle"}
                  onClick={() => (root ? chooseDestination() : create())}
                >
                  <FolderOpen size={16} />
                  <span>{destination || "Speicherort auswählen"}</span>
                </button>
                <label>
                  Auflösung
                  <select
                    disabled={status !== "idle"}
                    value={quality}
                    onChange={(e) => setQuality(+e.target.value)}
                  >
                    {[720, 1080, 1440, 2160].map((v) => (
                      <option key={v} value={v}>
                        {v === 2160 ? "4K" : v + "p"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Bildrate
                  <select
                    disabled={status !== "idle"}
                    value={fps}
                    onChange={(e) => setFps(+e.target.value)}
                  >
                    {[24, 30, 60].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label className="toggle">
                  <Mic size={18} /> Mikrofon separat
                  <input
                    disabled={status !== "idle"}
                    type="checkbox"
                    checked={mic}
                    onChange={(e) => setMic(e.target.checked)}
                  />
                </label>
                <label className="toggle muted">
                  <Volume2 size={18} /> Systemaudio{" "}
                  <span className="badge">NOCH OFFEN</span>
                </label>
                <p className="hint">
                  Nur das fertige Video landet im Zielordner. Format und
                  Qualität wählst du beim Export.
                </p>
                <div className="recordclock">
                  <span className={status === "recording" ? "dot" : ""} />
                  {fmt(elapsed)}
                  <small>
                    {status === "idle"
                      ? "Bereit zur Aufnahme"
                      : status === "paused"
                        ? "Pausiert"
                        : "Aufnahme läuft"}
                  </small>
                </div>
                <div className="buttons">
                  {status === "idle" ? (
                    <button
                      className="primary"
                      title={displayKey(shortcuts.record)}
                      disabled={busy}
                      onClick={start}
                    >
                      <Video size={18} /> Aufnahme starten
                    </button>
                  ) : (
                    <>
                      <button
                        aria-label={
                          status === "paused" ? "Fortsetzen" : "Pausieren"
                        }
                        onClick={pause}
                      >
                        {status === "paused" ? (
                          <Play size={16} />
                        ) : (
                          <Pause size={16} />
                        )}
                      </button>
                      <button className="danger" onClick={stop}>
                        <Square size={16} /> Stoppen
                      </button>
                      <button onClick={checkpoint}>
                        <Flag size={16} /> Checkpoint setzen
                      </button>
                      <button
                        onClick={() =>
                          commands.current({ action: "textToggle" })
                        }
                      >
                        <Type size={17} /> Textfeld
                      </button>
                      <button
                        disabled={!p.checkpoints.length}
                        onClick={() => commands.current({ action: "retake" })}
                      >
                        <RotateCcw size={17} /> Zurück
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="live-shortcuts">
              {Object.entries(recordingKeys).map(
                ([id, [label]]) =>
                  shortcuts[id] && (
                    <span key={id}>
                      <kbd>{displayKey(shortcuts[id])}</kbd> {label}
                    </span>
                  ),
              )}
            </div>
            <div className="sectiontitle">
              <h3>Checkpoints</h3>
              <button onClick={checkpoint}>
                <Plus size={16} /> Checkpoint setzen
              </button>
            </div>
            <p className="hint">
              Checkpoints werden live gesetzt, ohne die Aufnahme zu
              unterbrechen. Ein Rücksprung verändert nur die Schnittfolge,
              niemals deinen Computer.
            </p>
            {p.checkpoints.map((c) => (
              <div className="projectrow" key={c.id}>
                <Flag />
                <input
                  value={c.name}
                  onChange={(e) =>
                    change({
                      ...p,
                      checkpoints: p.checkpoints.map((x) =>
                        x.id === c.id ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                />
                <span>{fmt(c.time)}</span>
                <button onClick={() => restore(c.time)}>
                  <RotateCcw size={16} /> Neu aufnehmen
                </button>
              </div>
            ))}
          </section>
        )}
        {page === "editor" && (
          <StudioEditor
            key={root}
            project={p}
            shortcuts={shortcuts}
            onRecord={goToRecorder}
            destination={destination}
            onDestination={chooseDestination}
            recordingHeight={quality}
            recordingFps={fps}
            selected={selected}
            onSelected={setSelected}
            onSourceTime={setPlayhead}
            onChange={change}
            onUndo={undo}
            onRedo={redo}
            canUndo={history.current.length > 0}
            canRedo={future.current.length > 0}
            onImportAudio={importAudio}
            onImportVideo={importMedia}
            onExport={exportVideo}
            onError={notice}
          />
        )}
        {page === "settings" && (
          <section>
            <div className="eyebrow">SO WIE DU ARBEITEST</div>
            <h1>Dein Studio. Deine Regeln.</h1>
            <ShortcutSettings
              keys={shortcuts}
              active={status !== "idle"}
              update={(next) => {
                localStorage.studioKeys = JSON.stringify(next);
                setShortcuts(next);
              }}
            />
            <div className="panel settings">
              <h3>Erscheinungsbild</h3>
              <label>
                Farbschema
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="dark">Dunkel</option>
                  <option value="light">Hell</option>
                </select>
              </label>
              <h3>Projektspeicherung</h3>
              <p>
                Neue Aufnahmen und geöffnete Videos werden temporär bearbeitet.
                Wenn du später einzelne Takes, Spuren und Schnitte brauchst,
                sichere zusätzlich ein Projekt. Geöffnete Projekte speichern
                Änderungen automatisch.
              </p>
              <div className="buttons">
                <button disabled={!temporary} onClick={keepProject}>
                  <FolderOpen size={16} /> Projekt zusätzlich sichern
                </button>
                <button onClick={create}>
                  <Plus size={16} /> Neues Projekt
                </button>
              </div>
              <p>
                FFmpeg enthält GPL-Komponenten (libx264). Beachte vor einer
                Weitergabe THIRD_PARTY.md.
              </p>
            </div>
          </section>
        )}
        <footer>
          <span className="green" />
          {temporary
            ? "Temporärer Schnitt · Projekt sichern unter Einstellungen"
            : root
              ? "Automatische Speicherung aktiv"
              : "Kein Projekt geöffnet"}
          <span />
          {status !== "idle"
            ? "Aufnahme aktiv"
            : "Prozesswissen sicher auf deinem Gerät."}
        </footer>
      </main>
    </div>
  );
}
const floatingKind = location.hash.slice(1);
if (["pill", "text"].includes(floatingKind))
  document.documentElement.dataset.floating = floatingKind;
createRoot(document.getElementById("root")!).render(
  ["pill", "text"].includes(floatingKind) ? (
    <Floating kind={floatingKind} />
  ) : (
    <App />
  ),
);
