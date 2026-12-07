#include "NetworkManager.h"
#include "Config.h"
#include "Secrets.h"
#include <WiFi.h>
#include <esp_now.h>
#include <cstring>

namespace {
portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;
SensorPacket latestPacket{};
volatile bool packetAvailable = false;
volatile uint32_t lastRxMillis = 0;

void onDataRecv(const esp_now_recv_info_t* info,
                const uint8_t* data, int len) {
  if (info == nullptr || data == nullptr) return;
  if (memcmp(info->src_addr, Config::SENDER_MAC, 6) != 0) return;
  if (len != static_cast<int>(sizeof(SensorPacket))) return;

  SensorPacket packet{};
  memcpy(&packet, data, sizeof(packet));
  if (packet.magic != Config::PACKET_MAGIC) return;
  if ((packet.multiplexSignal & 0xFC) != 0) return;

  portENTER_CRITICAL(&mux);
  latestPacket = packet;
  lastRxMillis = millis();
  packetAvailable = true;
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
    Serial.printf("[WiFi] IP=%s channel=%ld\\n",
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
  Serial.println("[ESP-NOW] Empfang bereit.");
  return true;
}

bool takeLatestPacket(SensorPacket& packet, uint32_t& lastRx) {
  bool available;
  portENTER_CRITICAL(&mux);
  available = packetAvailable;
  if (available) {
    packet = latestPacket;
    packetAvailable = false;
  }
  lastRx = lastRxMillis;
  portEXIT_CRITICAL(&mux);
  return available;
}

uint32_t lastPacketMillis() {
  uint32_t value;
  portENTER_CRITICAL(&mux);
  value = lastRxMillis;
  portEXIT_CRITICAL(&mux);
  return value;
}
}
