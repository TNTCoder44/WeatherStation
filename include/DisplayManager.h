#pragma once
#include "Types.h"

namespace DisplayManager {
  void begin();
  void update(const SensorSnapshot& sensors, const WeatherData& weather,
              const RoomClimateData& roomClimate,
              bool wifiConnected, uint8_t wifiChannel);
  bool consumePageChange(int& page);
}
