#pragma once
#include "Types.h"

namespace RoomClimateManager {
  void begin();
  void update(const SensorSnapshot& sensors, const WeatherData& weather);
  const RoomClimateData& data();
}
