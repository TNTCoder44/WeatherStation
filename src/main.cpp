#include <Arduino.h>
#include <WiFi.h>
#include "Config.h"
#include "Secrets.h"
#include "Types.h"
#include "NetworkManager.h"
#include "WeatherManager.h"
#include "RoomClimateManager.h"
#include "CloudManager.h"
#include "DisplayManager.h"

namespace {
SensorSnapshot sensors;
bool initialSender1Packet = false;
bool initialSender2Packet = false;

void countRisingEdges(uint8_t previous, uint8_t current,
                      uint32_t& sensor1Count, uint32_t& sensor2Count) {
  if (!(previous & 0x01) && (current & 0x01)) ++sensor1Count;
  if (!(previous & 0x02) && (current & 0x02)) ++sensor2Count;
}

void processSensorPackets() {
  SensorPacket packet{};
  uint32_t rxTime = 0;
  if (NetworkService::takeLatestPacket(packet, rxTime)) {
    const uint8_t newValue = packet.multiplexSignal & 0x03;
    if (initialSender1Packet) {
      countRisingEdges(sensors.sender1Value, newValue,
                       sensors.sensor1Count, sensors.sensor2Count);
    }
    initialSender1Packet = true;
    sensors.sender1Value = newValue;

    Serial.printf("[ESP-NOW S1+S2] #%lu S1=%u S2=%u value=%u\n",
      static_cast<unsigned long>(packet.sequence),
      (newValue & 1) != 0, (newValue & 2) != 0, newValue);
  }

  if (NetworkService::takeLatestPacket2(packet, rxTime)) {
    const uint8_t newValue = packet.multiplexSignal & 0x03;
    if (initialSender2Packet) {
      countRisingEdges(sensors.sender2Value,
                       newValue, sensors.sensor3Count, sensors.sensor4Count);
    }
    initialSender2Packet = true;
    sensors.sender2Value = newValue;

    Serial.printf("[ESP-NOW S3+S4] #%lu S3=%u S4=%u value=%u\n",
      static_cast<unsigned long>(packet.sequence),
      (newValue & 1) != 0, (newValue & 2) != 0, newValue);
  }
}
}

void setup() {
  Serial.begin(115200);
  const uint32_t serialStart = millis();
  while (!Serial && millis() - serialStart < 5000UL) {
    delay(10);
  }
  delay(200);

  DisplayManager::begin();

  Serial.println("\n[System] Starte WeatherStation...");
  NetworkService::connectWiFi();

  Serial.print("[System] Display MAC: ");
  Serial.println(WiFi.macAddress());

  if (!NetworkService::beginEspNow()) {
    Serial.println("[System] ESP-NOW konnte nicht starten.");
  }

  RoomClimateManager::begin();
  WeatherManager::begin();
  CloudManager::begin();
  Serial.println("[System] Initialisierung abgeschlossen.");
}

void loop() {
  static uint32_t lastStatus = 0;
  processSensorPackets();

  const uint32_t lastPacket1 = NetworkService::lastPacketMillis();
  const uint32_t lastPacket2 = NetworkService::lastPacketMillis2();
  sensors.sender1Online = lastPacket1 != 0 &&
                          millis() - lastPacket1 <= Config::SENSOR_TIMEOUT_MS;
  sensors.sender2Online = lastPacket2 != 0 &&
                          millis() - lastPacket2 <= Config::SENSOR_TIMEOUT_MS;

  if (millis() - lastStatus >= 5000UL) {
    lastStatus = millis();
    const bool wifiConnected = WiFi.status() == WL_CONNECTED;
    const NetworkService::EspNowDiagnostics rx =
      NetworkService::getEspNowDiagnostics();
    Serial.printf("[Status] WLAN=%s, Kanal=%u; ESP-NOW Frames=%lu, Sender1=%lu, Sender2=%lu, fremde MAC=%lu, Laenge=%lu, Magic=%lu, Signal=%lu\n",
                  wifiConnected ? "verbunden" : "getrennt",
                  static_cast<unsigned>(wifiConnected ? WiFi.channel() : 0),
                  static_cast<unsigned long>(rx.callbacks),
                  static_cast<unsigned long>(rx.acceptedSender1),
                  static_cast<unsigned long>(rx.acceptedSender2),
                  static_cast<unsigned long>(rx.wrongSender),
                  static_cast<unsigned long>(rx.wrongLength),
                  static_cast<unsigned long>(rx.wrongMagic),
                  static_cast<unsigned long>(rx.invalidSignal));
  }

  WeatherManager::update();
  RoomClimateManager::update(sensors, WeatherManager::data());

  const bool wifiConnected = WiFi.status() == WL_CONNECTED;
  const uint8_t channel = wifiConnected ? WiFi.channel() : 0;

  DisplayManager::update(sensors, WeatherManager::data(),
                         RoomClimateManager::data(),
                         wifiConnected, channel);

  CloudManager::update(sensors, WeatherManager::data(),
                       RoomClimateManager::data());

  delay(5);
}
