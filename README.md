# WeatherStation – PlatformIO + Supabase

## 1. PlatformIO-Projekt öffnen
Öffne diesen Ordner in VS Code mit der PlatformIO-Erweiterung.

## 2. Lokale ESP32-Geheimnisse anlegen
Kopiere `include/Secrets.example.h` nach `include/Secrets.h`.
Trage WLAN-SSID, WLAN-Passwort, Edge-Function-URL und ein langes zufälliges
DEVICE_TOKEN ein. `Secrets.h` ist durch `.gitignore` ausgeschlossen.

## 3. Hardware
Pinbelegung, Sender-MAC, SensorPacket-Feldreihenfolge und Magic `0xCAFE`
wurden aus dem bisherigen Sketch übernommen. Der Sender muss weiterhin
denselben ESP-NOW-Kanal wie der Router verwenden.

## 4. Supabase
1. SQL aus `supabase/schema.sql` im SQL Editor ausführen.
2. Edge Function `ingest` deployen. Da die Funktion das eigene `x-device-token` prueft,
   muss sie ohne die zusaetzliche Supabase-JWT-Pruefung deployed werden:
   `supabase functions deploy ingest --no-verify-jwt`
3. Function Secret `DEVICE_TOKEN` setzen (z.B. mit `supabase secrets set DEVICE_TOKEN=...`).
4. In Supabase Dashboard die Edge-Function-URL kopieren und in `Secrets.h` eintragen.
5. In `website/config.example.js` zu `website/config.js` kopieren und Project URL
   sowie öffentlichen anon/publishable Key eintragen.

Den service_role Key niemals in den ESP32-Code oder die Webseite eintragen.

## 5. Webseite
Die Dateien im Ordner `website/` auf einem statischen Webhost bereitstellen.
`config.js` muss dort neben `index.html` liegen.

## Wichtige Hinweise
- Der Sketch verwendet `client.setInsecure()` für HTTPS nur als Prototyp.
  Für einen dauerhaften Betrieb sollte TLS-Zertifikatsprüfung eingerichtet werden.
- Die Wetterabfrage und der Cloud-Upload sind blockierende HTTP-Aufrufe. Für
  einen stabilen Dauerbetrieb sollte die Cloud-Kommunikation später in einen
  eigenen FreeRTOS-Task oder eine Queue ausgelagert werden.
- Der Sensorstatus und die Ereigniszähler liegen derzeit im RAM. Nach Neustart
  beginnen die Zähler wieder bei null, wie im bisherigen Sketch.
- Die Wetterdaten werden lokal alle 15 Minuten aktualisiert. Der Cloud-Upload
  erfolgt alle 30 Sekunden.
- Vor dem Hardwareeinsatz: Build, Display, Touch, ESP-NOW und Routerkanal testen.
