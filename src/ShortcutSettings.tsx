import React, { useState } from "react";
import { Keyboard, RotateCcw, X } from "lucide-react";
import {
  conflict,
  defaults,
  displayKey,
  editorKeys,
  keyFor,
  recordingKeys,
} from "./shortcuts.mjs";
export type Shortcuts = Record<string, string>;
export function loadShortcuts(): Shortcuts {
  try {
    const saved = JSON.parse(localStorage.studioKeys || "{}");
    const keys: Shortcuts = { ...defaults };
    for (const id of Object.keys(defaults))
      if (typeof saved[id] === "string") keys[id] = saved[id];
    return Object.keys(keys).some((id) => conflict(keys, id, keys[id]))
      ? defaults
      : keys;
  } catch {
    return defaults;
  }
}
export function ShortcutSettings({
  keys,
  update,
  active,
}: {
  keys: Shortcuts;
  update: (keys: Shortcuts) => void;
  active: boolean;
}) {
  const [editing, setEditing] = useState(""),
    [error, setError] = useState("");
  function finish() {
    setEditing("");
    setError("");
  }
  function bind(id: string, key: string) {
    const warning = conflict(keys, id, key);
    if (warning) return setError(warning);
    update({ ...keys, [id]: key });
    finish();
  }
  return (
    <div className="panel settings shortcut-settings">
      <div className="sectiontitle">
        <h3>
          <Keyboard size={18} /> Tastenkombinationen
        </h3>
        <button
          disabled={active}
          onClick={() => {
            finish();
            update(defaults);
          }}
        >
          <RotateCcw size={14} />
          Standard wiederherstellen
        </button>
      </div>
      <p>
        Klicke auf ein Kürzel und drücke die neue Kombination. Esc bricht ab, ×
        deaktiviert das Kürzel.
      </p>
      {[recordingKeys, editorKeys].map((group, i) => (
        <React.Fragment key={i}>
          <h3>{i ? "Videoeditor" : "Aufnahme"}</h3>
          {!i && (
            <p>
              Starte im Aufnahmefenster. Während der Aufnahme funktionieren die
              Kürzel auch in anderen Apps.
            </p>
          )}
          <div className="shortcut-grid">
            {Object.entries(group).map(([id, [label]]) => (
              <div className="shortcut-row" key={id}>
                <span>{label}</span>
                <button
                  className={editing === id ? "listening" : ""}
                  disabled={active}
                  aria-label={label + " ändern"}
                  onClick={() => {
                    setEditing(id);
                    setError("");
                  }}
                  onBlur={finish}
                  onKeyDown={(e) => {
                    if (editing !== id || e.key === "Tab") return;
                    e.preventDefault();
                    if (e.key === "Escape") return finish();
                    if (
                      e.repeat ||
                      ["Shift", "Control", "Alt", "Meta"].includes(e.key)
                    )
                      return;
                    const key = keyFor(e);
                    if (key) bind(id, key);
                    else
                      setError(
                        "Bitte Buchstaben, Ziffern, F-Tasten oder Navigationstasten verwenden.",
                      );
                  }}
                >
                  {editing === id ? "Tasten drücken …" : displayKey(keys[id])}
                </button>
                <button
                  aria-label={label + " deaktivieren"}
                  disabled={active || !keys[id]}
                  onClick={() => bind(id, "")}
                >
                  <X size={14} />
                </button>
                {editing === id && error && <small role="alert">{error}</small>}
              </div>
            ))}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
