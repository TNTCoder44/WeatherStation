#pragma once
#include <Arduino.h>
#include "Types.h"

namespace NetworkService {
  bool connectWiFi();
  bool beginEspNow();
  bool takeLatestPacket(SensorPacket& packet, uint32_t& lastRx);
  uint32_t lastPacketMillis();
}
