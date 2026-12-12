#pragma once

// Kopiere diese Datei zu Secrets.h und trage deine Werte ein.

#define WIFI_SSID "DEIN_WLAN_NAME"
#define WIFI_PASSWORD "DEIN_WLAN_PASSWORT"

// URL deiner Supabase Edge Function, z.B.
// https://<PROJECT-REF>.supabase.co/functions/v1/ingest
#define CLOUD_FUNCTION_URL "https://DEIN-PROJEKT.supabase.co/functions/v1/ingest"

// Eigenes zufälliges Gerätetoken. Dasselbe Token als Secret
// DEVICE_TOKEN in der Supabase Edge Function hinterlegen.
#define DEVICE_TOKEN "HIER_EIN_LANGES_ZUFAELLIGES_TOKEN_EINTRAGEN"
