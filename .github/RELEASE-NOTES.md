## Checkpoint Studio 0.7.1

Dieses Update behebt den Signaturfehler der Mac-App aus Version 0.7.0. Die App und ihre Hilfsprogramme erhalten beim Verpacken eine Ad-hoc-Signatur. Vor der Veröffentlichung prüft GitHub Actions die fertige DMG-Datei und startet den Editor direkt daraus.

### Installation

- **macOS mit Apple-Chip** – Öffne `Checkpoint-Studio-macOS-arm64.dmg` und ziehe Checkpoint Studio in den Ordner „Programme“. Die App hat keine Apple Developer ID und ist nicht von Apple notarisiert. macOS kann beim ersten Start weiterhin eine Warnung anzeigen.
- **Windows x64** – Führe `Checkpoint-Studio-Windows-x64-Setup.exe` aus. Der Installer ist unsigniert. Der Upgrade-Test prüft den Wechsel von Version 0.7.0 auf 0.7.1.

Schließe Checkpoint Studio vor dem Update und sichere offene Projekte über **Einstellungen → Projekt zusätzlich sichern**. Bereits gespeicherte Projekte bleiben kompatibel.

Die Funktionen aus 0.7.0 bleiben erhalten. Dazu gehören das Fortsetzen bestehender Videos, anpassbare Tastenkombinationen und der Export als einzelne Videodatei mit Fortschrittsanzeige.

[Prüfprotokoll](https://github.com/xdmqxi/checkpoint-studio/blob/v0.7.1/VALIDATION.md) · [Drittanbieter-Lizenzen](https://github.com/xdmqxi/checkpoint-studio/blob/v0.7.1/THIRD_PARTY.md)
