#pragma once
#include <Arduino.h>

struct SensorPacket {
  uint16_t magic;
  uint8_t multiplexSignal;
  uint32_t sequence;
  uint32_t uptime;
};
static_assert(sizeof(SensorPacket) == 12,
              "SensorPacket must match the ESP-NOW sender payload");

struct WeatherData {
  float temperature = 0.0f;
  float humidity = 0.0f;
  float windSpeed = 0.0f;
  int weatherCode = -1;
  uint32_t updatedAtMillis = 0;
  String description = "Keine Daten";
  bool valid = false;
};

struct SensorSnapshot {
  uint8_t sender1Value = 0;
  uint8_t sender2Value = 0;
  uint32_t sensor1Count = 0;
  uint32_t sensor2Count = 0;
  uint32_t sensor3Count = 0;
  uint32_t sensor4Count = 0;
  bool sender1Online = false;
  bool sender2Online = false;
};

struct RoomClimateData {
  float temperature = 0.0f;
  float humidity = 0.0f;
  float indoorAbsoluteHumidity = 0.0f;
  float outdoorAbsoluteHumidity = 0.0f;
  float indoorOutdoorHumidityDifference = 0.0f;
  bool humidityComparisonValid = false;
  bool valid = false;
  String recommendationCode = "evaluating";
  String recommendation = "Pruefe Messwerte";
};
