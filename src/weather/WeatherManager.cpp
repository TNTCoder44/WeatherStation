#include "WeatherManager.h"
#include "Config.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

namespace {
WeatherData weather;
uint32_t lastAttempt = 0;
bool attempted = false;

String descriptionFor(int code) {
  if (code == 0) return "Sonnig";
  if (code == 1) return "Meist sonnig";
  if (code == 2) return "Teilweise wolkig";
  if (code == 3) return "Bewoelkt";
  if (code == 45 || code == 48) return "Nebel";
  if (code >= 51 && code <= 57) return "Nieselregen";
  if (code >= 61 && code <= 67) return "Regen";
  if (code >= 71 && code <= 77) return "Schneefall";
  if (code >= 80 && code <= 82) return "Regenschauer";
  if (code >= 85 && code <= 86) return "Schneeschauer";
  if (code >= 95) return "Gewitter";
  return "Unbekannt";
}

bool fetch() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.printf("[Wetter] WLAN nicht verbunden (Status %d).\n",
                  static_cast<int>(WiFi.status()));
    return false;
  }

  String url = "https://api.open-meteo.com/v1/forecast?latitude=" +
    String(Config::LATITUDE, 5) + "&longitude=" +
    String(Config::LONGITUDE, 5) +
    "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m"
    "&timezone=Europe%2FZurich";

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;
  http.setTimeout(8000);
  if (!http.begin(client, url)) {
    Serial.println("[Wetter] HTTPS-Anfrage konnte nicht gestartet werden.");
    return false;
  }

  const int status = http.GET();
  if (status != HTTP_CODE_OK) {
    Serial.printf("[Wetter] HTTP-Fehler: %d (%s)\n",
                  status, http.errorToString(status).c_str());
    http.end();
    return false;
  }

  const String response = http.getString();
  http.end();

  JsonDocument doc;
  const DeserializationError error = deserializeJson(doc, response);
  if (error) {
    Serial.printf("[Wetter] JSON-Fehler: %s\n", error.c_str());
    return false;
  }

  if (doc["error"] | false) {
    const char* reason = doc["reason"] | "unbekannter API-Fehler";
    Serial.printf("[Wetter] API-Fehler: %s\n", reason);
    return false;
  }

  JsonObjectConst current = doc["current"];
  if (current.isNull()) {
    Serial.println("[Wetter] API-Antwort enthaelt keine current-Daten.");
    return false;
  }

  const int code = current["weather_code"] | -1;
  if (code < 0 || current["temperature_2m"].isNull() ||
      current["relative_humidity_2m"].isNull() ||
      current["wind_speed_10m"].isNull()) {
    Serial.println("[Wetter] API-Antwort enthaelt unvollstaendige Wetterdaten.");
    return false;
  }

  weather.temperature = current["temperature_2m"].as<float>();
  weather.humidity = current["relative_humidity_2m"].as<float>();
  weather.windSpeed = current["wind_speed_10m"].as<float>();
  weather.weatherCode = code;
  weather.updatedAtMillis = millis();
  weather.description = descriptionFor(code);
  weather.valid = true;
  Serial.printf("[Wetter] Aktualisiert: %.1f C, %.0f%%, code=%d, Wind %.1f km/h\n",
                weather.temperature, weather.humidity, weather.weatherCode,
                weather.windSpeed);
  return true;
}
}

namespace WeatherManager {
void begin() {
  attempted = false;
  lastAttempt = 0;
}
void update() {
  if (weather.valid &&
      millis() - weather.updatedAtMillis > 30UL * 60UL * 1000UL) {
    weather.valid = false;
    Serial.println("[Wetter] Messwerte sind aelter als 30 Minuten.");
  }
  if (WiFi.status() != WL_CONNECTED) return;
  const uint32_t interval = weather.valid ?
    Config::WEATHER_INTERVAL_MS : Config::WEATHER_RETRY_MS;
  if (attempted && millis() - lastAttempt < interval) return;
  attempted = true;
  lastAttempt = millis();
  fetch();
}
const WeatherData& data() { return weather; }
}
