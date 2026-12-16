# Checkpoint Studio 0.7.1 – Schnittplatz

## Neues Video oder weiter aufnehmen

1. **Neue Aufnahme** öffnet die Quellenauswahl. Wähle Bildschirm oder Fenster und den Zielordner für das fertige Video. Mikrofon, Auflösung und Bildrate kannst du vor der Aufnahme ändern.
2. **Video oder Projekt öffnen** lädt ein vorhandenes MP4, MOV, WebM, MKV, AVI, M4V oder eine Datei `project.checkpoint`. Über **Weiter aufnehmen** im Editor kannst du neue Takes an die bestehende Sequenz anhängen. Eine fertige Videodatei enthält keine separat bearbeitbaren ursprünglichen Schnitte oder Checkpoints.
3. **Video exportieren** öffnet die Auswahl von Dateiname, Zielordner, Format, Auflösung, Bildrate und Qualität. MP4 ist voreingestellt. MP4, MOV und MKV verwenden H.264 und AAC. WebM verwendet VP9 und Opus. Auflösungen von 720p bis 4K sowie 24, 30 und 60 fps sind wählbar. Bei gleichem Dateinamen wird eine Nummer ergänzt.
4. Der Balken folgt der verarbeiteten Videodauer. 100 % erscheinen nach dem Speichern der Datei. Im Zielordner entsteht kein zusätzlicher Projektordner.
5. Temporäre Takes und Schnitte werden beim Beenden oder Wechseln verworfen. Um sie dauerhaft zu behalten, wähle vorher **Einstellungen → Projekt zusätzlich sichern**. Bestehende Projektordner werden weiter automatisch gespeichert.

## Tastenkombinationen

Unter **Einstellungen → Tastenkombinationen** auf ein Kürzel klicken und die neue Kombination drücken. Esc bricht ab, × deaktiviert ein Kürzel. Die Änderungen bleiben nach dem Neustart erhalten. „Standard wiederherstellen“ setzt alle Belegungen zurück.

| Funktion | macOS | Windows |
| --- | --- | --- |
| Start / Stopp | Ctrl + Umschalt + R | Strg + Alt + R |
| Pause / Fortsetzen | Ctrl + Umschalt + P | Strg + Alt + P |
| Checkpoint | Ctrl + Umschalt + M | Strg + Alt + M |
| Zurück zum Checkpoint | Ctrl + Umschalt + B | Strg + Alt + B |
| Live-Text | Ctrl + Umschalt + T | Strg + Alt + T |
| Exportdialog im Editor | ⌘ + E | Strg + E |

Starten kannst du im Aufnahmefenster. Solange die Aufnahme läuft oder pausiert ist, funktionieren die Aufnahmebefehle auch in anderen Anwendungen, sofern das Betriebssystem die Kombination freigibt. Die folgenden Beschreibungen beziehen sich auf die Standardbelegung.

Nach dem Stoppen einer Aufnahme öffnet sich der Editor. Er arbeitet nicht-destruktiv: Clips verweisen auf Ausschnitte aus Originaldateien. Löschen eines Timeline-Clips entfernt keine Originaldatei.

## Medien und Vorschau

- **Video importieren** übernimmt MP4, MOV, WEBM, MKV, AVI und M4V. Die App behält die Originaldatei und erzeugt eine MP4-Arbeitskopie mit kompatiblem Video und Ton.
- **Audio importieren** übernimmt WAV, MP3, M4A, FLAC, OGG, AAC, AIFF/AIF, WMA und OPUS. Die App behält das Original und erstellt eine WAV-Arbeitskopie. Ein beschädigtes oder nicht decodierbares Medium führt zu einer Fehlermeldung.
- Importiertes Video wird hinten an V1 angehängt. Importiertes Audio wird am Abspielkopf auf einer freien Audiospur eingefügt. Projektmedien lassen sich durchsuchen. Audio kann dort separat vorgehört und erneut eingefügt werden.
- **Leertaste** oder der Wiedergabeknopf spielt die gesamte Videosequenz ab, über Schnitte und verschiedene Takes hinweg. Die Musik läuft zur Sequenzzeit synchron. Anfang/Ende springen an die Grenzen der Videosequenz. ←/→ geht einen Frame bei 30 fps weiter; mit Umschalt einen Sekunden-Schritt.

## Video schneiden

1. In der Timeline auf einen Video-Clip klicken.
2. Die Clipkanten ziehen oder unten **Start/Ende (Sekunden)** ändern. Weggekürzte Stellen lassen sich bis zu den ursprünglichen Quellgrenzen wieder aufziehen.
3. **Teilen** schneidet am Abspielkopf. Alternativ **C** drücken und mit der Rasierklinge direkt in den Clip klicken. **V** aktiviert wieder das Auswahlwerkzeug.
4. Video-Clips zum Umordnen auf andere Clips ziehen. Ein Take aus den Projektmedien kann auch erneut auf V1 gezogen werden.
5. **Duplizieren** fügt eine Kopie hinter dem Clip ein. **Löschen & nachrücken** schließt die entstandene Videolücke. Musikclips behalten beim Videoschnitt ihre absolute Sequenzposition.
6. Im Eigenschaftenbereich kann der Ton eines Video-Clips leiser gestellt oder stummgeschaltet werden. Der Aufnahmemixer regelt Mikrofon und System-/Videoton für alle Clips.

## Musik und Sprache bearbeiten

- Es werden nur vorhandene Audioquellen angezeigt: Mikrofon und PC-/Videoton, wenn die verwendeten Videoclips diese Quellen enthalten, sowie eine eigene Zeile je importiertem Audio-Clip. Leere Reserve-Spuren gibt es nicht. Überlappende Audioclips werden zusammen gemischt.
- Die Wellenform wird aus echten Audiosamples berechnet. Den Körper eines Audio-Clips horizontal verschieben; jeder importierte Audio-Clip behält seine eigene Zeile. Die Kanten kürzen den Quellausschnitt.
- Mit eingeschaltetem **Einrasten (S)** rasten verschobene Audioclips an Videoschnitten, Checkpoints und dem Abspielkopf ein. **Alt** beim Ziehen umgeht es vorübergehend.
- Nach Auswahl eines Audio-Clips zeigt der Eigenschaftenbereich Position, Quell-Start/-Ende, Lautstärke, Einblenden und Ausblenden. Fades werden in Sekunden eingestellt und in Vorschau sowie Export angewendet.
- **Teilen**, **Duplizieren** und **Audio entfernen** wirken auf den ausgewählten Audio-Clip. Die Rasierklinge funktioniert auch hier. Entfernte Audio-Clips bleiben als Original in den Projektmedien verfügbar.
- **Stummschalten** nimmt den jeweiligen Audio-Clip aus Vorschau und Export.

## Checkpoints, Speichern und Export

- **M** oder **Checkpoint** setzt eine Markierung am Abspielkopf. Markierungen lassen sich benennen, anspringen und entfernen. Sie bleiben an ihren Video-Quellstellen verankert, wenn Videoclips umgeordnet oder gekürzt werden.
- Änderungen werden automatisch im geöffneten Projektordner gespeichert. Für einen anderen Rechner den ganzen Projektordner einschließlich `media/` kopieren.
- **⌘/Strg+Z**: Rückgängig; **⌘/Strg+Umschalt+Z** bzw. **⌘/Strg+Y**: Wiederholen; **⌘/Strg+D**: Duplizieren; **⌘/Strg+K**: Teilen; **Entf/Backspace**: ausgewählten Clip entfernen.
- **Video exportieren** bietet Standardqualität für kleinere Dateien und hohe Qualität für mehr Details. Die Ausgabe enthält die gesamte Videosequenz mit allen aktiven Audiospuren und Fades. Der Export zeigt den Fortschritt an. Audioclips nach dem Videoende werden abgeschnitten; sie verlängern die Videosequenz nicht.

## Umfang

Ein Schnittplatz im Stil professioneller Videoeditoren mit eigenem dunklem SAP-Workflow-Design. Enthalten sind eine Videospur und dynamische Audiobereiche, keine übereinanderliegenden Videospuren, Videoübergänge, Farbkorrektur, Untertitel- oder KI-Funktionen. Die Aufnahme enthält Bildschirm und optional Mikrofon; Systemton-Aufnahme bleibt in dieser Version deaktiviert. Importierter Videoton wird unterstützt. Eine Windows-x64-Version wird gebaut. Editor, Audioimporte und Export sind auf einem Windows-Runner geprüft; echte Windows-Bildschirm-/Mikrofonaufnahme bleibt gesondert zu prüfen.

## Fenster und Programm-Updates

Der Editor teilt die verfügbare Fensterhöhe zwischen Vorschau und Timeline auf; die Spuren behalten eine feste Höhe und können innerhalb der Timeline gescrollt werden. Bei langen Medienlisten und Eigenschaften bleibt die Navigation im jeweiligen Panel.

Windows: Im Installations-Wizard wird eine erkannte Vorgängerversion angezeigt. Die neue Installation ersetzt die vorherigen Programmdateien; Einstellungen und extern gespeicherte Projektordner bleiben erhalten. Auf dem Mac die App erneut in Programme ziehen und die vorhandene App ersetzen. Bereits heruntergeladene EXE-/DMG-Dateien im Downloads-Ordner werden nicht automatisch gelöscht.

Die X-Taste an der Mikrofon-/PC-Zeile entfernt diese Quelle aus der Sequenz und dem Export. Die Originaldateien bleiben erhalten. Im Aufnahmemixer kann sie wieder hinzugefügt werden. Beim Entfernen eines importierten Audio-Clips verschwindet dessen komplette Zeile; die Originaldatei bleibt in den Projektmedien.

Die Spurhöhen bleiben konstant. Zusätzliche Spuren werden ausschliesslich innerhalb des Timeline-Bereichs nach oben/unten gescrollt; die übrige Arbeitsfläche bewegt sich dabei nicht.
