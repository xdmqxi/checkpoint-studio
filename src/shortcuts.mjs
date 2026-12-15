const mac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform);
const primary = mac ? "Command+" : "Control+";
const live = mac ? "Control+Shift+" : "Control+Alt+";
export const recordingKeys = {
  record: ["Aufnahme starten / stoppen", live + "R"],
  pause: ["Pause / Fortsetzen", live + "P"],
  checkpoint: ["Checkpoint setzen", live + "M"],
  retake: ["Zum letzten Checkpoint", live + "B"],
  textToggle: ["Live-Text ein- / ausblenden", live + "T"],
};
export const editorKeys = {
  play: ["Wiedergabe / Pause", "Space"],
  cut: ["Teilen", primary + "K"],
  duplicate: ["Duplizieren", primary + "D"],
  remove: ["Clip entfernen", "Delete"],
  backspace: ["Clip entfernen (alternativ)", "Backspace"],
  undo: ["Rückgängig", primary + "Z"],
  redo: ["Wiederholen", primary + "Shift+Z"],
  redoAlt: ["Wiederholen (alternativ)", primary + "Y"],
  razor: ["Rasierklinge", "C"],
  select: ["Auswahlwerkzeug", "V"],
  snap: ["Einrasten", "S"],
  marker: ["Checkpoint setzen", "M"],
  prev: ["Ein Bild zurück", "Left"],
  next: ["Ein Bild vor", "Right"],
  prevSecond: ["Eine Sekunde zurück", "Shift+Left"],
  nextSecond: ["Eine Sekunde vor", "Shift+Right"],
  home: ["Zum Anfang", "Home"],
  end: ["Zum Ende", "End"],
  export: ["Video exportieren", primary + "E"],
};
export const defaults = Object.fromEntries(
  Object.entries({ ...recordingKeys, ...editorKeys }).map(([id, [, key]]) => [
    id,
    key,
  ]),
);
export function keyFor(e) {
  let key = e.key;
  if (key === " ") key = "Space";
  else if (/^Arrow/.test(key)) key = key.slice(5);
  else if (/^[A-Za-z0-9]$/.test(key)) key = key.toUpperCase();
  else if (e.altKey && /^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
  else if (!/^(F([1-9]|1\d|2[0-4])|Home|End|Delete|Backspace)$/.test(key))
    return "";
  return [
    e.metaKey && "Command",
    e.ctrlKey && "Control",
    e.altKey && "Alt",
    e.shiftKey && "Shift",
    key,
  ]
    .filter(Boolean)
    .join("+");
}
export function displayKey(key) {
  const names = new Map([
    ["Command", "⌘"],
    ["Control", mac ? "Ctrl" : "Strg"],
    ["Alt", mac ? "⌥" : "Alt"],
    ["Shift", "⇧"],
    ["Space", "Leertaste"],
    ["Backspace", "⌫"],
    ["Delete", "Entf"],
    ["Left", "←"],
    ["Right", "→"],
    ["Up", "↑"],
    ["Down", "↓"],
    ["Home", "Pos1"],
    ["End", "Ende"],
  ]);
  return key
    ? key
        .split("+")
        .map((k) => names.get(k) || k)
        .join(" + ")
    : "Aus";
}
export function conflict(keys, id, key) {
  if (!key) return "";
  if (id in recordingKeys && !/^(Command|Control|Alt)\+|^F\d+$/.test(key))
    return "Für die Aufnahme bitte Strg, ⌘ oder Alt kombinieren oder eine F-Taste verwenden.";
  if (
    [
      primary + "Q",
      primary + "W",
      primary + "R",
      primary + "Shift+R",
      "Alt+F4",
    ].includes(key)
  )
    return "Diese Kombination ist für die App reserviert.";
  const group = id in recordingKeys ? recordingKeys : editorKeys;
  const taken = Object.keys(group).find(
    (other) => other !== id && keys[other] === key,
  );
  return taken ? "Bereits belegt für „" + group[taken][0] + "“." : "";
}
export function actionFor(group, keys, e) {
  if (
    e.isComposing ||
    e.defaultPrevented ||
    e.target?.closest?.('input,textarea,select,[contenteditable="true"]')
  )
    return;
  const key = keyFor(e);
  return key && Object.keys(group).find((id) => keys[id] === key);
}
