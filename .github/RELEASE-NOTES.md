## Checkpoint Studio 0.7.0

- **Weiter aufnehmen** hängt neue Aufnahmen an vorhandene Videos oder Projekte an. Die ursprüngliche Videodatei bleibt erhalten.
- **Tastenkombinationen** für Aufnahme und Schnitt lassen sich anpassen, deaktivieren und zurücksetzen. Aufnahmebefehle funktionieren während der Aufnahme auch in anderen Apps.
- **Video exportieren** bietet MP4, MOV, MKV oder WebM, Auflösungen bis 4K, 24/30/60 fps und zwei Qualitätsstufen. Ein Balken und eine Prozentanzeige zeigen den Fortschritt.
- Im gewählten Ordner landet nur die fertige Datei. Bei Namenskonflikten wird eine Nummer angehängt.

**Wichtig für spätere Bearbeitung** – Neue Aufnahmen und geöffnete Videos verwenden einen temporären Arbeitsbereich. Vor dem Beenden oder Wechseln unter **Einstellungen → Projekt zusätzlich sichern** die bearbeitbaren Einzelspuren und Schnitte behalten. Bereits gespeicherte Projekte bleiben kompatibel.

### Installation und Updates

**Windows x64:** `Checkpoint-Studio-Windows-x64-Setup.exe` herunterladen und ausführen.
**macOS Apple Silicon:** `Checkpoint-Studio-macOS-arm64.dmg` öffnen und die App in Programme ziehen.

Für Updates die neue Version über die vorhandene installieren. Projektordner bleiben separat erhalten. Es gibt noch keinen automatischen Installer in der App.

Diese Entwicklungsbuilds sind nicht signiert bzw. notarisiert. Die genaue Liste der ausgeführten Prüfungen steht in `VALIDATION.md`; daraus folgt keine Zusicherung für ungetestete Betriebssysteme. Die mitgelieferten Drittanbieter-Lizenzen und Hinweise stehen in `THIRD_PARTY.md` und in den App-Ressourcen. Keine offizielle SAP- oder Adobe-Anwendung und keine SAP-Systemanbindung.

Die Spurhöhen bleiben konstant. Zusätzliche Spuren werden ausschliesslich innerhalb des Timeline-Bereichs nach oben/unten gescrollt; die übrige Arbeitsfläche bewegt sich dabei nicht.
