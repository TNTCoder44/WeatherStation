#pragma once
#include <Arduino.h>
#include "Types.h"

namespace NetworkService {
  struct EspNowDiagnostics {
    uint32_t callbacks = 0;
    uint32_t acceptedSender1 = 0;
    uint32_t acceptedSender2 = 0;
    uint32_t wrongSender = 0;
    uint32_t wrongLength = 0;
    uint32_t wrongMagic = 0;
    uint32_t invalidSignal = 0;
    uint8_t lastSource[6] = {};
    int lastLength = 0;
  };

  bool connectWiFi();
  bool beginEspNow();
  bool takeLatestPacket(SensorPacket& packet, uint32_t& lastRx);
  bool takeLatestPacket2(SensorPacket& packet, uint32_t& lastRx);
  uint32_t lastPacketMillis();
  uint32_t lastPacketMillis2();
  EspNowDiagnostics getEspNowDiagnostics();
}
