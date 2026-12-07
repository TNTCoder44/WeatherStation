#pragma once
#include "Types.h"

namespace DisplayManager {
  void begin();
  void update(const SensorSnapshot& sensors, const WeatherData& weather,
              bool wifiConnected, uint8_t wifiChannel);
  bool consumePageChange(int& page);
}
