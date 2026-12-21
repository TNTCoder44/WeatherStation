#include "CloudManager.h"
#include "Config.h"
#include "Secrets.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <freertos/FreeRTOS.h>
#include <freertos/semphr.h>
#include <freertos/task.h>

namespace {
uint32_t lastUpload = 0;
bool firstUpload = true;
TaskHandle_t uploadTaskHandle = nullptr;
SemaphoreHandle_t uploadMutex = nullptr;
bool uploadPending = false;

struct UploadSnapshot {
  SensorSnapshot sensors;
  WeatherData weather;
  RoomClimateData roomClimate;
};

UploadSnapshot pendingUpload;

bool upload(const SensorSnapshot& sensors, const WeatherData& weather,
            const RoomClimateData& roomClimate) {
  if (WiFi.status() != WL_CONNECTED) return false;
  if (String(CLOUD_FUNCTION_URL).indexOf("DEIN-PROJEKT") >= 0) {
    Serial.println("[Cloud] URL noch nicht konfiguriert.");
    return false;
  }

  WiFiClientSecure client;
  // Entwicklungsmodus; fuer Produktivbetrieb TLS-Zertifikat validieren.
  client.setInsecure();

  HTTPClient http;
  http.setTimeout(8000);
  if (!http.begin(client, CLOUD_FUNCTION_URL)) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-token", DEVICE_TOKEN);

  JsonDocument doc;
  const bool window1Closed = (sensors.sender1Value & 0x01) != 0;
  const bool window2Closed = (sensors.sender1Value & 0x02) != 0;
  const bool window3Closed = (sensors.sender2Value & 0x01) != 0;
  const bool window4Closed = (sensors.sender2Value & 0x02) != 0;
  doc["window1_closed"] = window1Closed;
  doc["window2_closed"] = window2Closed;
  doc["window3_closed"] = window3Closed;
  doc["window4_closed"] = window4Closed;
  // Keep the original names for existing clients; true means magnet detected/closed.
  doc["sensor1_detected"] = window1Closed;
  doc["sensor2_detected"] = window2Closed;
  doc["sensor3_detected"] = window3Closed;
  doc["sensor4_detected"] = window4Closed;
  doc["sensor1_count"] = sensors.sensor1Count;
  doc["sensor2_count"] = sensors.sensor2Count;
  doc["sensor3_count"] = sensors.sensor3Count;
  doc["sensor4_count"] = sensors.sensor4Count;
  doc["sensor_online"] = sensors.sender1Online;
  doc["sender1_online"] = sensors.sender1Online;
  doc["sender2_online"] = sensors.sender2Online;
  doc["room_climate_valid"] = roomClimate.valid;
  if (roomClimate.valid) {
    doc["room_temperature"] = roomClimate.temperature;
    doc["room_humidity"] = roomClimate.humidity;
  }
  doc["humidity_comparison_valid"] = roomClimate.humidityComparisonValid;
  if (roomClimate.humidityComparisonValid) {
    doc["indoor_absolute_humidity"] = roomClimate.indoorAbsoluteHumidity;
    doc["outdoor_absolute_humidity"] = roomClimate.outdoorAbsoluteHumidity;
    doc["indoor_outdoor_humidity_difference"] =
      roomClimate.indoorOutdoorHumidityDifference;
  }
  doc["ventilation_code"] = roomClimate.recommendationCode;
  doc["ventilation_recommendation"] = roomClimate.recommendation;
  doc["weather_valid"] = weather.valid;
  if (weather.valid) {
    doc["temperature"] = weather.temperature;
    doc["humidity"] = weather.humidity;
    doc["wind_speed"] = weather.windSpeed;
    doc["weather_code"] = weather.weatherCode;
    doc["weather_description"] = weather.description;
  }

  String body;
  serializeJson(doc, body);
  const int status = http.POST(body);
  http.end();

  Serial.printf("[Cloud] Upload HTTP %d\n", status);
  return status >= 200 && status < 300;
}

void uploadWorker(void*) {
  for (;;) {
    ulTaskNotifyTake(pdTRUE, portMAX_DELAY);

    while (true) {
      UploadSnapshot snapshot;
      xSemaphoreTake(uploadMutex, portMAX_DELAY);
      const bool hasPendingUpload = uploadPending;
      if (hasPendingUpload) {
        snapshot = pendingUpload;
        uploadPending = false;
      }
      xSemaphoreGive(uploadMutex);

      if (!hasPendingUpload) break;
      upload(snapshot.sensors, snapshot.weather, snapshot.roomClimate);
    }
  }
}
}

namespace CloudManager {
void begin() {
  firstUpload = true;
  lastUpload = 0;
  uploadMutex = xSemaphoreCreateMutex();
  if (uploadMutex == nullptr) {
    Serial.println("[Cloud] Upload-Task Mutex konnte nicht erstellt werden.");
    return;
  }

  const BaseType_t taskCreated = xTaskCreate(
    uploadWorker, "cloud-upload", 12288, nullptr, 1, &uploadTaskHandle);
  if (taskCreated != pdPASS) {
    uploadTaskHandle = nullptr;
    Serial.println("[Cloud] Upload-Hintergrundtask konnte nicht erstellt werden.");
  }
}
void update(const SensorSnapshot& sensors, const WeatherData& weather,
            const RoomClimateData& roomClimate) {
  if (!firstUpload && millis() - lastUpload < Config::CLOUD_INTERVAL_MS) return;
  firstUpload = false;
  lastUpload = millis();
  if (uploadTaskHandle == nullptr) return;

  xSemaphoreTake(uploadMutex, portMAX_DELAY);
  pendingUpload.sensors = sensors;
  pendingUpload.weather = weather;
  pendingUpload.roomClimate = roomClimate;
  uploadPending = true;
  xSemaphoreGive(uploadMutex);

  xTaskNotifyGive(uploadTaskHandle);
}
}
