const commands = ["record", "pause", "checkpoint", "retake", "textToggle"];
// Register only for the lifetime of a recording, including pauses.
module.exports = function hotkeys(globalShortcut, send) {
  const registered = new Set();
  let signature = "";
  function clear() {
    for (const key of registered) globalShortcut.unregister(key);
    registered.clear();
    signature = "";
  }
  function update(state) {
    if (state.status === "idle") {
      clear();
      return;
    }
    const keys = state.shortcuts || {};
    const next = JSON.stringify(commands.map((id) => keys[id]));
    if (next === signature) return;
    clear();
    signature = next;
    const unavailable = [];
    for (const id of commands) {
      const key = keys[id];
      if (!key) continue;
      if (
        !/^(?:(?:Command|Control|Alt|Shift)\+)*(?:[A-Z0-9]|F(?:[1-9]|1\d|2[0-4])|Space|Left|Right|Up|Down|Home|End|Delete|Backspace)$/.test(
          key,
        ) ||
        !(/^(Command|Control|Alt)\+/.test(key) || /^F\d+$/.test(key))
      ) {
        unavailable.push(id);
        continue;
      }
      try {
        let last = -Infinity;
        if (
          globalShortcut.register(key, () => {
            const now = Date.now();
            if (now - last > 350)
              send({ action: id === "record" ? "stop" : id });
            last = now;
          })
        ) {
          registered.add(key);
          continue;
        }
      } catch {
        /* Reserved by the OS */
      }
      unavailable.push(id);
    }
    send({ action: "hotkeyStatus", unavailable });
  }
  return { update, clear };
};
