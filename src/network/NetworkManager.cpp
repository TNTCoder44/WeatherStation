#include "NetworkManager.h"
#include "Config.h"
#include "Secrets.h"
#include <WiFi.h>
#include <esp_now.h>
#include <cstring>

namespace {
portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
SensorPacket latestPacket1{};
SensorPacket latestPacket2{};
volatile bool packetAvailable1 = false;
volatile bool packetAvailable2 = false;
volatile uint32_t lastRxMillis1 = 0;
volatile uint32_t lastRxMillis2 = 0;
NetworkService::EspNowDiagnostics diagnostics;

void onDataRecv(const esp_now_recv_info_t* info,
                const uint8_t* data, int len) {
  portENTER_CRITICAL(&mux);
  ++diagnostics.callbacks;
  portEXIT_CRITICAL(&mux);

  if (info == nullptr || info->src_addr == nullptr || data == nullptr) return;
  portENTER_CRITICAL(&mux);
  memcpy(diagnostics.lastSource, info->src_addr, sizeof(diagnostics.lastSource));
  diagnostics.lastLength = len;
  portEXIT_CRITICAL(&mux);

  const bool sender1 = memcmp(info->src_addr, Config::SENDER_MAC, 6) == 0;
  const bool sender2 = memcmp(info->src_addr, Config::SENDER2_MAC, 6) == 0;
  if (!sender1 && !sender2) {
    portENTER_CRITICAL(&mux);
    ++diagnostics.wrongSender;
    portEXIT_CRITICAL(&mux);
    return;
  }
  if (len != static_cast<int>(sizeof(SensorPacket))) {
    portENTER_CRITICAL(&mux);
    ++diagnostics.wrongLength;
    portEXIT_CRITICAL(&mux);
    return;
  }

  SensorPacket packet{};
  memcpy(&packet, data, sizeof(packet));
  if (packet.magic != Config::PACKET_MAGIC) {
    portENTER_CRITICAL(&mux);
    ++diagnostics.wrongMagic;
    portEXIT_CRITICAL(&mux);
    return;
  }
  if ((packet.multiplexSignal & 0xFC) != 0) {
    portENTER_CRITICAL(&mux);
    ++diagnostics.invalidSignal;
    portEXIT_CRITICAL(&mux);
    return;
  }

  portENTER_CRITICAL(&mux);
  if (sender1) {
    ++diagnostics.acceptedSender1;
    latestPacket1 = packet;
    lastRxMillis1 = millis();
    packetAvailable1 = true;
  } else {
    ++diagnostics.acceptedSender2;
    latestPacket2 = packet;
    lastRxMillis2 = millis();
    packetAvailable2 = true;
  }
  portEXIT_CRITICAL(&mux);
}
}

namespace NetworkService {
bool connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  const uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED &&
         millis() - start < 15000UL) {
    delay(250);
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[WiFi] IP=%s channel=%ld\n",
                  WiFi.localIP().toString().c_str(),
                  static_cast<long>(WiFi.channel()));
    return true;
  }

  Serial.println("[WiFi] Verbindung fehlgeschlagen.");
  return false;
}

bool beginEspNow() {
  if (esp_now_init() != ESP_OK) {
    Serial.println("[ESP-NOW] Initialisierung fehlgeschlagen.");
    return false;
  }
  if (esp_now_register_recv_cb(onDataRecv) != ESP_OK) {
    Serial.println("[ESP-NOW] Callback konnte nicht registriert werden.");
    return false;
  }
  Serial.printf("[ESP-NOW] Empfang bereit; Kanal=%u, Paketgroesse=%u Byte.\n",
                static_cast<unsigned>(WiFi.channel()),
                static_cast<unsigned>(sizeof(SensorPacket)));
  Serial.println("[ESP-NOW] Sender 1: 44:BD:8D:46:47:50");
  Serial.println("[ESP-NOW] Sender 2: B8:1F:3F:E4:ED:64");
  return true;
}

bool takeLatestPacket(SensorPacket& packet, uint32_t& lastRx) {
  bool available;
  portENTER_CRITICAL(&mux);
  available = packetAvailable1;
  if (available) {
    packet = latestPacket1;
    packetAvailable1 = false;
  }
  lastRx = lastRxMillis1;
  portEXIT_CRITICAL(&mux);
  return available;
}

bool takeLatestPacket2(SensorPacket& packet, uint32_t& lastRx) {
  bool available;
  portENTER_CRITICAL(&mux);
  available = packetAvailable2;
  if (available) {
    packet = latestPacket2;
    packetAvailable2 = false;
  }
  lastRx = lastRxMillis2;
  portEXIT_CRITICAL(&mux);
  return available;
}

uint32_t lastPacketMillis() {
  uint32_t value;
  portENTER_CRITICAL(&mux);
  value = lastRxMillis1;
  portEXIT_CRITICAL(&mux);
  return value;
}

uint32_t lastPacketMillis2() {
  uint32_t value;
  portENTER_CRITICAL(&mux);
  value = lastRxMillis2;
  portEXIT_CRITICAL(&mux);
  return value;
}

EspNowDiagnostics getEspNowDiagnostics() {
  EspNowDiagnostics value;
  portENTER_CRITICAL(&mux);
  value = diagnostics;
  portEXIT_CRITICAL(&mux);
  return value;
}
}
