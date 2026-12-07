#include <Arduino.h>
#include <WiFi.h>
#include "Config.h"
#include "Secrets.h"
#include "Types.h"
#include "NetworkManager.h"
#include "WeatherManager.h"
#include "CloudManager.h"
#include "DisplayManager.h"

namespace {
SensorSnapshot sensors;
uint32_t lastRxMillis = 0;
bool initialSensorPacket = false;
uint8_t previousValue = 0;

void processSensorPacket() {
  SensorPacket packet{};
  uint32_t rxTime = 0;
  if (!NetworkService::takeLatestPacket(packet, rxTime)) return;

  const uint8_t newValue = packet.multiplexSignal & 0x03;
  if (!initialSensorPacket) {
    sensors.value = newValue;
    previousValue = newValue;
    initialSensorPacket = true;
  } else {
    if (!(previousValue & 0x01) && (newValue & 0x01)) ++sensors.sensor1Count;
    if (!(previousValue & 0x02) && (newValue & 0x02)) ++sensors.sensor2Count;
    sensors.value = newValue;
    previousValue = newValue;
  }
  lastRxMillis = rxTime;

  Serial.printf("[ESP-NOW] #%lu S1=%u S2=%u value=%u\\n",
    static_cast<unsigned long>(packet.sequence),
    (newValue & 1) != 0, (newValue & 2) != 0, newValue);
}
}

void setup() {
  Serial.begin(115200);
  delay(200);

  DisplayManager::begin();

  Serial.println("\\n[System] Starte WeatherStation...");
  NetworkService::connectWiFi();

  Serial.print("[System] Display MAC: ");
  Serial.println(WiFi.macAddress());

  if (!NetworkService::beginEspNow()) {
    Serial.println("[System] ESP-NOW konnte nicht starten.");
  }

  WeatherManager::begin();
  CloudManager::begin();
  Serial.println("[System] Initialisierung abgeschlossen.");
}

void loop() {
  processSensorPacket();

  const uint32_t lastPacket = NetworkService::lastPacketMillis();
  sensors.online = lastPacket != 0 &&
                   millis() - lastPacket <= Config::SENSOR_TIMEOUT_MS;

  WeatherManager::update();

  const bool wifiConnected = WiFi.status() == WL_CONNECTED;
  const uint8_t channel = wifiConnected ? WiFi.channel() : 0;

  DisplayManager::update(sensors, WeatherManager::data(),
                         wifiConnected, channel);

  CloudManager::update(sensors, WeatherManager::data());

  delay(5);
}
