#pragma once
#include <Arduino.h>

struct __attribute__((packed)) SensorPacket {
  uint16_t magic;
  uint8_t multiplexSignal;
  uint32_t sequence;
  uint32_t uptime;
};

struct WeatherData {
  float temperature = 0.0f;
  float humidity = 0.0f;
  float windSpeed = 0.0f;
  int weatherCode = -1;
  String description = "Keine Daten";
  bool valid = false;
};

struct SensorSnapshot {
  uint8_t value = 0;
  uint32_t sensor1Count = 0;
  uint32_t sensor2Count = 0;
  bool online = false;
};
