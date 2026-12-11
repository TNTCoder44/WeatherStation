#pragma once
#include "Types.h"

namespace CloudManager {
  void begin();
  void update(const SensorSnapshot& sensors, const WeatherData& weather,
              const RoomClimateData& roomClimate);
}
